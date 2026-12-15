import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isValidUuid } from '@/lib/username-utils'

const IP_RATE_LIMIT_MAX = 5
const IP_RATE_LIMIT_WINDOW_SEC = 15 * 60

const fallbackIpMap = new Map<string, { count: number; timestamp: number }>()

function getClientIpHash(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')
  const rawIp =
    (forwarded ? forwarded.split(',')[0].trim() : null) ||
    req.headers.get('x-real-ip')?.trim() ||
    'unknown'
  const salt = process.env.WEBHOOK_SECRET || 'wishlink-ip-rl-salt'
  return crypto.createHmac('sha256', salt).update(rawIp).digest('hex').slice(0, 32)
}

async function checkReserveIpRateLimit(ipHash: string): Promise<boolean> {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { data, error } = await supabaseAdmin.rpc('check_rate_limit', {
        p_key: `reserve_ip:${ipHash}`,
        p_max_requests: IP_RATE_LIMIT_MAX,
        p_window_seconds: IP_RATE_LIMIT_WINDOW_SEC,
      })
      if (!error && typeof data === 'boolean') {
        return data
      }
    } catch {
      // Fallback to in-process limiter if DB RPC unavailable
    }
  }

  const now = Date.now()
  const windowMs = IP_RATE_LIMIT_WINDOW_SEC * 1000
  const existing = fallbackIpMap.get(ipHash)
  if (existing && now - existing.timestamp < windowMs) {
    if (existing.count >= IP_RATE_LIMIT_MAX) return false
    existing.count++
  } else {
    fallbackIpMap.set(ipHash, { count: 1, timestamp: now })
  }
  return true
}

async function verifyTurnstileIfConfigured(token: string | undefined): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true
  if (!token || typeof token !== 'string' || !token.trim()) return false

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret,
        response: token.trim(),
      }),
    })
    const payload = (await res.json().catch(() => null)) as { success?: boolean } | null
    return Boolean(payload?.success)
  } catch {
    return false
  }
}

export async function POST(req: Request) {
  try {
    const ipHash = getClientIpHash(req)
    const allowed = await checkReserveIpRateLimit(ipHash)
    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many reservation attempts from this network. Please wait 15 minutes.' },
        { status: 429 }
      )
    }

    const body = (await req.json().catch(() => null)) as {
      wishlist_item_id?: string
      is_anonymous?: boolean
      gifter_contact?: string | null
      gifter_email?: string | null
      turnstile_token?: string
    } | null

    if (!body || !isValidUuid(body.wishlist_item_id)) {
      return NextResponse.json({ error: 'Valid wishlist item ID is required.' }, { status: 400 })
    }

    const turnstileOk = await verifyTurnstileIfConfigured(body.turnstile_token)
    if (!turnstileOk) {
      return NextResponse.json(
        { error: 'Human verification failed. Please retry the security check.' },
        { status: 403 }
      )
    }

    const isAnonymous = body.is_anonymous !== false
    const gifterContact = isAnonymous
      ? null
      : typeof body.gifter_contact === 'string'
      ? body.gifter_contact.trim()
      : ''

    if (!isAnonymous && !gifterContact) {
      return NextResponse.json(
        { error: 'Please provide your name or a short note.' },
        { status: 400 }
      )
    }
    if (gifterContact && gifterContact.length > 200) {
      return NextResponse.json(
        { error: 'Note is too long (maximum 200 characters).' },
        { status: 400 }
      )
    }

    const rawEmail =
      typeof body.gifter_email === 'string' ? body.gifter_email.trim().toLowerCase() : ''
    if (rawEmail && (rawEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail))) {
      return NextResponse.json(
        { error: 'Please enter a valid email address for status updates.' },
        { status: 400 }
      )
    }

    // Resolve optional authenticated user to enforce self-reservation block
    let actorUserId: string | null = null
    try {
      const supabase = await createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      actorUserId = user?.id ?? null
    } catch {
      actorUserId = null
    }

    const { data, error: rpcError } = await supabaseAdmin.rpc('reserve_gift', {
      p_wishlist_item_id: body.wishlist_item_id,
      p_is_anonymous: isAnonymous,
      p_gifter_contact: gifterContact,
      p_gifter_email: rawEmail || null,
      p_actor_user_id: actorUserId,
    })

    if (rpcError) {
      const code = (rpcError as { code?: string }).code
      const msg = rpcError.message || 'Unable to reserve this gift.'
      const status =
        code === '42501'
          ? 403
          : code === '54000'
          ? 429
          : code === '55000'
          ? 409
          : code === '22023' || code === '22004'
          ? 400
          : 400
      return NextResponse.json({ error: msg, code }, { status })
    }

    const result = Array.isArray(data) ? data[0] : data
    if (!result?.reservation_id || !result?.access_token) {
      return NextResponse.json(
        { error: 'Reservation succeeded but ticket token was not returned.' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        reservation_id: result.reservation_id,
        access_token: result.access_token,
      },
      {
        status: 201,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    )
  } catch {
    return NextResponse.json(
      { error: 'Unable to reserve this gift right now.' },
      { status: 500 }
    )
  }
}
