import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import * as cheerio from 'cheerio'
import dns from 'node:dns/promises'
import net from 'node:net'
import http from 'node:http'
import https from 'node:https'
import {
  isRestrictedIP,
  validateExternalFetchUrl,
  selectPinnedPublicAddress,
  isAllowedHtmlContentType,
} from '@/lib/network-security.mjs'

const RATE_LIMIT_WINDOW_SEC = 60
const MAX_REQUESTS = 50
const MAX_RESPONSE_SIZE = 4 * 1024 * 1024 // 4 MB
const FETCH_TOTAL_TIMEOUT_MS = 8000 // Total budget for DNS + connect + headers + body
const MAX_REDIRECTS = 4

const fallbackRateLimitMap = new Map<string, { count: number; timestamp: number }>()

async function checkExtractRateLimit(userId: string): Promise<boolean> {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { data, error } = await supabaseAdmin.rpc('check_rate_limit', {
        p_key: `extract:${userId}`,
        p_max_requests: MAX_REQUESTS,
        p_window_seconds: RATE_LIMIT_WINDOW_SEC,
      })
      if (!error && typeof data === 'boolean') {
        return data
      }
    } catch {
      // Fall back to in-process rate limiter if DB RPC is unavailable
    }
  }

  const now = Date.now()
  const windowMs = RATE_LIMIT_WINDOW_SEC * 1000
  const entry = fallbackRateLimitMap.get(userId)

  if (entry && now - entry.timestamp < windowMs) {
    if (entry.count >= MAX_REQUESTS) {
      return false
    }
    entry.count++
  } else {
    fallbackRateLimitMap.set(userId, { count: 1, timestamp: now })
  }

  if (fallbackRateLimitMap.size > 1000) {
    for (const [key, value] of fallbackRateLimitMap.entries()) {
      if (now - value.timestamp > windowMs) {
        fallbackRateLimitMap.delete(key)
      }
    }
  }

  return true
}

/**
 * Resolves and pins a hostname to a validated public IP address (preventing DNS rebinding TOCTOU).
 */
async function resolveAndPinPublicAddress(
  hostname: string
): Promise<{ address: string; family: 4 | 6 }> {
  const ipFamily = net.isIP(hostname)
  if (ipFamily === 4 || ipFamily === 6) {
    if (isRestrictedIP(hostname)) {
      throw new Error('Target host is restricted or invalid.')
    }
    return { address: hostname, family: ipFamily }
  }

  const addresses = await dns.lookup(hostname, { all: true })
  const pinned = selectPinnedPublicAddress(addresses)
  if (!pinned) {
    throw new Error('Domain resolves to a restricted or private address.')
  }
  return { address: pinned.address, family: pinned.family === 6 ? 6 : 4 }
}

/**
 * Performs an HTTP/HTTPS GET pinned to the pre-validated IP address with a strict total deadline,
 * socket peer verification, Content-Type checking, and bounded response streaming.
 */
async function fetchPinnedHop(
  parsedUrl: URL,
  pinned: { address: string; family: 4 | 6 },
  remainingMs: number
): Promise<{
  status: number
  location: string | null
  contentType: string | null
  html: string
}> {
  if (remainingMs <= 0) {
    throw new Error('Request deadline exceeded.')
  }

  const isHttps = parsedUrl.protocol === 'https:'
  const transport = isHttps ? https : http

  return new Promise((resolve, reject) => {
    let settled = false
    const finishErr = (err: Error) => {
      if (settled) return
      settled = true
      clearTimeout(deadlineTimer)
      reject(err)
    }

    const requestOptions: https.RequestOptions = {
      protocol: parsedUrl.protocol,
      hostname: parsedUrl.hostname,
      port: parsedUrl.port ? Number(parsedUrl.port) : isHttps ? 443 : 80,
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      method: 'GET',
      servername: parsedUrl.hostname,
      lookup: (_hostname, _opts, cb) => {
        cb(null, pinned.address, pinned.family)
      },
      headers: {
        Host: parsedUrl.host,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9,bn;q=0.8',
        'Upgrade-Insecure-Requests': '1',
      },
    }

    const req = transport.request(requestOptions, (res) => {
      const remoteAddr = res.socket?.remoteAddress
      if (remoteAddr && isRestrictedIP(remoteAddr)) {
        res.destroy()
        req.destroy()
        finishErr(new Error('Connected peer resolved to a restricted network address.'))
        return
      }

      const status = res.statusCode ?? 0
      const rawLocation = res.headers.location
      const location = Array.isArray(rawLocation) ? rawLocation[0] ?? null : rawLocation ?? null
      const rawContentType = res.headers['content-type']
      const contentType = Array.isArray(rawContentType)
        ? rawContentType[0] ?? null
        : rawContentType ?? null

      if (status >= 300 && status < 400) {
        res.resume()
        if (settled) return
        settled = true
        clearTimeout(deadlineTimer)
        resolve({ status, location, contentType, html: '' })
        return
      }

      if (contentType && !isAllowedHtmlContentType(contentType)) {
        res.destroy()
        req.destroy()
        finishErr(new Error('Unsupported content type for product preview.'))
        return
      }

      const chunks: Buffer[] = []
      let totalBytes = 0

      res.on('data', (chunk: Buffer) => {
        totalBytes += chunk.length
        if (totalBytes > MAX_RESPONSE_SIZE) {
          res.destroy()
          req.destroy()
          if (settled) return
          settled = true
          clearTimeout(deadlineTimer)
          resolve({
            status,
            location,
            contentType,
            html: Buffer.concat(chunks).toString('utf-8'),
          })
          return
        }
        chunks.push(chunk)
      })

      res.on('end', () => {
        if (settled) return
        settled = true
        clearTimeout(deadlineTimer)
        resolve({
          status,
          location,
          contentType,
          html: Buffer.concat(chunks).toString('utf-8'),
        })
      })

      res.on('error', (err) => {
        finishErr(err instanceof Error ? err : new Error('Response stream error'))
      })
    })

    const deadlineTimer = setTimeout(() => {
      req.destroy(new Error('Metadata fetch timed out.'))
      finishErr(new Error('Metadata fetch timed out.'))
    }, remainingMs)

    req.on('error', (err) => {
      finishErr(err instanceof Error ? err : new Error('Request failed'))
    })

    req.end()
  })
}

/**
 * Safely fetches HTML while pinning each hop's IP and enforcing a single total deadline.
 */
async function fetchSafeHtml(initialUrl: string): Promise<{ html: string; status: number }> {
  let currentUrl = initialUrl
  let redirectsCount = 0
  const deadlineAt = Date.now() + FETCH_TOTAL_TIMEOUT_MS

  while (redirectsCount <= MAX_REDIRECTS) {
    const remainingMs = deadlineAt - Date.now()
    if (remainingMs <= 0) {
      throw new Error('Request deadline exceeded.')
    }

    const validation = validateExternalFetchUrl(currentUrl)
    if (!validation.valid || !validation.parsedUrl || !validation.hostname) {
      throw new Error(validation.error || 'Destination URL failed security validation.')
    }

    const pinned = await resolveAndPinPublicAddress(validation.hostname)
    const result = await fetchPinnedHop(validation.parsedUrl, pinned, deadlineAt - Date.now())

    if (result.status >= 300 && result.status < 400) {
      if (!result.location) {
        throw new Error('Redirect returned with missing location header.')
      }
      currentUrl = new URL(result.location, currentUrl).toString()
      redirectsCount++
      continue
    }

    return { html: result.html, status: result.status }
  }

  throw new Error('Too many redirects.')
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json(
      { error: 'Authentication required to extract product links.' },
      { status: 401 }
    )
  }

  const allowed = await checkExtractRateLimit(user.id)
  if (!allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait a moment before inspecting more links.' },
      { status: 429 }
    )
  }

  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body.url !== 'string') {
      return NextResponse.json({ error: 'Valid URL is required.' }, { status: 400 })
    }

    const targetUrl = body.url.trim()
    const preflight = validateExternalFetchUrl(targetUrl)
    if (!preflight.valid) {
      return NextResponse.json(
        { error: preflight.error || 'Invalid URL provided.' },
        { status: 400 }
      )
    }

    let html = ''
    try {
      const fetched = await fetchSafeHtml(targetUrl)
      html = fetched.html
    } catch (fetchErr: unknown) {
      let safeHost = 'unknown-host'
      try {
        safeHost = new URL(targetUrl).hostname
      } catch {
        // Ignore malformed URL during logging
      }
      console.warn(
        'Network fetch notice for host:',
        safeHost,
        fetchErr instanceof Error ? fetchErr.message : 'Fetch error'
      )
    }

    const $ = cheerio.load(html || '')

    let title: string | null = null
    let image_url: string | null = null
    let price: string | null = null
    let currency: string = 'USD'

    // 1. JSON-LD Structured Data Extraction
    $('script[type="application/ld+json"]').each((_, elem) => {
      try {
        const text = $(elem).text()
        if (!text) return

        const json = JSON.parse(text)
        const items = Array.isArray(json)
          ? json
          : json['@graph']
          ? Array.isArray(json['@graph'])
            ? json['@graph']
            : [json['@graph']]
          : [json]

        for (const item of items) {
          const typeStr = Array.isArray(item['@type'])
            ? item['@type'].join(' ')
            : String(item['@type'] || '')
          if (
            typeStr.includes('Product') ||
            typeStr.includes('IndividualProduct') ||
            typeStr.includes('ItemPage')
          ) {
            if (!title && item.name) {
              title = String(item.name).trim()
            }
            if (!image_url && item.image) {
              const imgVal = Array.isArray(item.image) ? item.image[0] : item.image
              if (typeof imgVal === 'string') {
                image_url = imgVal
              } else if (imgVal && typeof imgVal === 'object') {
                image_url = imgVal.contentUrl || imgVal.url || null
              }
            }
            if (!price && item.offers) {
              const offersList = Array.isArray(item.offers) ? item.offers : [item.offers]
              const offer = offersList[0]
              if (offer) {
                const rawOfferPrice = offer.price || offer.lowPrice || offer.highPrice
                if (rawOfferPrice) {
                  price = String(rawOfferPrice).trim()
                }
                if (offer.priceCurrency) {
                  currency = String(offer.priceCurrency).toUpperCase().trim()
                }
              }
            }
          }
        }
      } catch {
        // Ignore unparseable JSON-LD blocks
      }
    })

    // 2. OpenGraph / Twitter Cards / Meta Tags
    if (!title) {
      title =
        $('meta[property="og:title"]').attr('content') ||
        $('meta[name="twitter:title"]').attr('content') ||
        $('meta[property="product:title"]').attr('content') ||
        $('h1').first().text().trim() ||
        $('title').text().trim() ||
        null
    }

    if (!image_url) {
      image_url =
        $('meta[property="og:image:secure_url"]').attr('content') ||
        $('meta[property="og:image"]').attr('content') ||
        $('meta[name="twitter:image"]').attr('content') ||
        $('meta[name="twitter:image:src"]').attr('content') ||
        $('meta[property="product:image"]').attr('content') ||
        $('link[rel="image_src"]').attr('href') ||
        null
    }

    if (!price) {
      const rawPrice =
        $('meta[property="product:price:amount"]').attr('content') ||
        $('meta[property="og:price:amount"]').attr('content') ||
        $('[itemprop="price"]').attr('content') ||
        $('[itemprop="price"]').text().trim() ||
        $('.priceToPay .a-price-whole').first().text().trim() ||
        $('.a-price .a-offscreen').first().text().trim() ||
        $('.pdp-price').first().text().trim() ||
        $('[data-price]').attr('data-price') ||
        null

      const rawCurrency =
        $('meta[property="product:price:currency"]').attr('content') ||
        $('meta[property="og:price:currency"]').attr('content') ||
        $('[itemprop="priceCurrency"]').attr('content') ||
        null

      if (rawCurrency) {
        currency = rawCurrency.toUpperCase().trim()
      }
      if (rawPrice) {
        price = rawPrice
      }
    }

    // 3. Embedded Script Scanning
    if (!price || !image_url || !title) {
      $('script').each((_, elem) => {
        const text = $(elem).text()
        if (!text) return

        if (!image_url) {
          const imgMatch =
            text.match(/"(?:mainImage|primaryImage|preview_image|productImage|image)":\s*"(https?:\\\/\\\/[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i) ||
            text.match(/"(?:mainImage|primaryImage|preview_image|productImage|image)":\s*"(https?:\/\/[^"]+\.(?:jpg|jpeg|png|webp)[^"]*)"/i)
          if (imgMatch?.[1]) {
            image_url = imgMatch[1].replace(/\\\//g, '/')
          }
        }

        if (!price) {
          const priceMatch =
            text.match(/"(?:salePrice|finalPrice|price|discountPrice)":\s*\{[^}]*"value":\s*([0-9.]+)/) ||
            text.match(/"(?:salePrice|finalPrice|price|discountPrice)":\s*"([0-9.]+)"/) ||
            text.match(/"priceAmount":\s*([0-9.]+)/)
          if (priceMatch?.[1]) {
            price = priceMatch[1]
          }
        }

        if (currency === 'USD') {
          const currMatch =
            text.match(/"currency":\s*"([A-Z]{3})"/) ||
            text.match(/"priceCurrency":\s*"([A-Z]{3})"/)
          if (currMatch?.[1]) {
            currency = currMatch[1].toUpperCase()
          }
        }
      })
    }

    // 4. DOM Primary Image Fallback
    if (!image_url) {
      const imgCandidate =
        $('img#landingImage').attr('src') ||
        $('img[data-old-hires]').attr('data-old-hires') ||
        $('img[data-a-dynamic-image]').attr('src') ||
        $('img.product-image').attr('src') ||
        $('img[itemprop="image"]').attr('src') ||
        $('.gallery-preview-panel__image').attr('src') ||
        $('img[src*="/products/"]').attr('src') ||
        $('img[src*="/product/"]').attr('src') ||
        $('img[src*="/storage/app/public/"]').attr('src')

      if (imgCandidate) {
        image_url = imgCandidate
      }
    }

    // 5. URL Slug Fallback
    if (!title || title.toLowerCase() === 'error' || title.toLowerCase() === 'not found' || title.length < 3) {
      try {
        const parsed = new URL(targetUrl)
        const segments = parsed.pathname.split('/').filter(Boolean)
        const lastSegment = segments[segments.length - 1] || segments[segments.length - 2] || ''

        const cleanSlug = lastSegment
          .replace(/[-_]i[0-9]+.*$/i, '')
          .replace(/\.html?$/i, '')
          .replace(/[-_]+/g, ' ')
          .trim()

        if (cleanSlug.length > 3) {
          title = cleanSlug
            .split(' ')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ')
        }
      } catch {
        // Ignore slug parse failures
      }
    }

    if (title) {
      title = title
        .split(/\s*[-–—|]\s*(Amazon|eBay|Nike|Etsy|Walmart|Target|AliExpress|Daraz|ePharma|IKEA)/i)[0]
        .trim()
      if (title.length > 250) {
        title = title.slice(0, 247) + '...'
      }
    }

    if (image_url) {
      try {
        const resolvedImg = new URL(image_url, targetUrl).toString()
        const imgCheck = validateExternalFetchUrl(resolvedImg)
        image_url = imgCheck.valid ? resolvedImg : null
      } catch {
        image_url = null
      }
    }

    let formattedPrice = ''
    if (price) {
      const cleaned = String(price).replace(/[^\d.,]/g, '').trim()
      if (cleaned) {
        formattedPrice = `${currency !== 'USD' ? `${currency} ` : ''}${cleaned}`
      }
    }

    return NextResponse.json({
      success: true,
      title: title || '',
      image_url: image_url || '',
      image: image_url || '',
      price: formattedPrice || '',
      displayPrice: formattedPrice || '',
      currency: currency || 'USD',
    })
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to extract product details from URL.',
        title: '',
        image_url: '',
        image: '',
        price: '',
        currency: 'USD',
      },
      { status: 200 }
    )
  }
}
