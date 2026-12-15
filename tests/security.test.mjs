import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  isPrivateOrReservedIP,
  validateExternalFetchUrl,
  selectPinnedPublicAddress,
  isAllowedHtmlContentType,
} from '../lib/network-security.mjs'
import { resolveTokenFromUrl } from '../lib/token-utils.mjs'
import { parsePriceString, formatCurrencyAmount } from '../lib/currency.ts'
import { generateWelcomeEmail, generateReservationLifecycleEmail } from '../lib/email/templates.ts'
import { parseAppError } from '../lib/error-utils.ts'
import {
  normalizeHttpUrl,
  validateHttpUrl,
  getSafeHttpUrl,
  getSafeSiteUrl,
  getSafeNextPath,
} from '../lib/url-utils.ts'
import {
  RESERVED_HANDLES,
  isReservedHandle,
  validateHandleCandidate,
  isValidUuid,
  escapeSqlLikePattern,
} from '../lib/username-utils.ts'

describe('Wishlink Engineering & Security Test Suite', () => {
  describe('SSRF, IP Pinning, Redirect & Content-Type Guards', () => {
    it('should block IPv4 loopback addresses', () => {
      assert.equal(isPrivateOrReservedIP('127.0.0.1'), true)
      assert.equal(isPrivateOrReservedIP('127.1.2.3'), true)
      assert.equal(isPrivateOrReservedIP('0.0.0.0'), true)
    })

    it('should block AWS / Cloud instance metadata endpoints', () => {
      assert.equal(isPrivateOrReservedIP('169.254.169.254'), true)
      assert.equal(isPrivateOrReservedIP('169.254.1.1'), true)
    })

    it('should block RFC 1918 and CGNAT private subnets', () => {
      assert.equal(isPrivateOrReservedIP('10.0.0.1'), true)
      assert.equal(isPrivateOrReservedIP('10.255.255.255'), true)
      assert.equal(isPrivateOrReservedIP('192.168.1.1'), true)
      assert.equal(isPrivateOrReservedIP('172.16.0.1'), true)
      assert.equal(isPrivateOrReservedIP('172.31.255.255'), true)
      assert.equal(isPrivateOrReservedIP('100.64.0.1'), true)
      assert.equal(isPrivateOrReservedIP('172.32.0.1'), false)
      assert.equal(isPrivateOrReservedIP('100.128.0.1'), false)
    })

    it('should block IPv6 loopback, link-local (full fe80::/10), ULA (fc00::/7), and brackets', () => {
      assert.equal(isPrivateOrReservedIP('::1'), true)
      assert.equal(isPrivateOrReservedIP('[::1]'), true)
      assert.equal(isPrivateOrReservedIP('fe80::1'), true)
      assert.equal(isPrivateOrReservedIP('fe90::1'), true)
      assert.equal(isPrivateOrReservedIP('febf::1'), true)
      assert.equal(isPrivateOrReservedIP('fc00::1'), true)
      assert.equal(isPrivateOrReservedIP('fd12:3456::1'), true)
    })

    it('should block IPv4-mapped IPv6 bypass attempts (dotted and hex forms)', () => {
      assert.equal(isPrivateOrReservedIP('::ffff:127.0.0.1'), true)
      assert.equal(isPrivateOrReservedIP('[::ffff:127.0.0.1]'), true)
      assert.equal(isPrivateOrReservedIP('::ffff:169.254.169.254'), true)
      assert.equal(isPrivateOrReservedIP('::ffff:10.0.0.1'), true)
      assert.equal(isPrivateOrReservedIP('::ffff:7f00:1'), true)
      assert.equal(isPrivateOrReservedIP('::ffff:a9fe:a9fe'), true)
    })

    it('should allow legitimate public IPv4 and IPv6 addresses', () => {
      assert.equal(isPrivateOrReservedIP('8.8.8.8'), false)
      assert.equal(isPrivateOrReservedIP('1.1.1.1'), false)
      assert.equal(isPrivateOrReservedIP('142.250.190.46'), false)
      assert.equal(isPrivateOrReservedIP('2606:4700:4700::1111'), false)
    })

    it('should reject credentials, unsupported ports, and private targets in external fetch URLs', () => {
      assert.equal(validateExternalFetchUrl('https://user:pass@amazon.com/item').valid, false)
      assert.equal(validateExternalFetchUrl('https://amazon.com:8443/item').valid, false)
      assert.equal(validateExternalFetchUrl('http://amazon.com:8080/item').valid, false)
      assert.equal(validateExternalFetchUrl('http://169.254.169.254/latest/meta-data').valid, false)
      assert.equal(validateExternalFetchUrl('file:///etc/passwd').valid, false)
      assert.equal(validateExternalFetchUrl('javascript:alert(1)').valid, false)
      assert.equal(validateExternalFetchUrl('https://www.amazon.com/dp/B001').valid, true)
      assert.equal(validateExternalFetchUrl('https://www.amazon.com:443/dp/B001').valid, true)
    })

    it('should reject mixed DNS answers containing any private IP when pinning', () => {
      assert.equal(
        selectPinnedPublicAddress([
          { address: '93.184.216.34', family: 4 },
          { address: '169.254.169.254', family: 4 },
        ]),
        null
      )
      assert.deepEqual(
        selectPinnedPublicAddress([{ address: '93.184.216.34', family: 4 }]),
        { address: '93.184.216.34', family: 4 }
      )
    })

    it('should allow only HTML/XHTML Content-Types for metadata extraction', () => {
      assert.equal(isAllowedHtmlContentType('text/html; charset=utf-8'), true)
      assert.equal(isAllowedHtmlContentType('application/xhtml+xml'), true)
      assert.equal(isAllowedHtmlContentType('application/json'), false)
      assert.equal(isAllowedHtmlContentType('image/png'), false)
      assert.equal(isAllowedHtmlContentType('application/pdf'), false)
      assert.equal(isAllowedHtmlContentType(null), false)
    })
  })

  describe('Reservation Token URL Handling (Fragment-Only DEC-003)', () => {
    it('should extract token from URL fragment hash', () => {
      const token = resolveTokenFromUrl('#token=abc1234567890abcdef')
      assert.equal(token, 'abc1234567890abcdef')
    })

    it('should extract token when combined with other hash parameters', () => {
      const token = resolveTokenFromUrl('#view=ticket&token=secret_hex_9988&source=mobile')
      assert.equal(token, 'secret_hex_9988')
    })

    it('should require exact token parameter name boundaries', () => {
      assert.equal(resolveTokenFromUrl('#my_token=wrong&token=right'), 'right')
      assert.equal(resolveTokenFromUrl('#foo_token=wrong'), null)
    })

    it('should properly URL-decode complex tokens and tolerate malformed percent encoding', () => {
      const token = resolveTokenFromUrl('#token=abc%2Bdef%3D123')
      assert.equal(token, 'abc+def=123')

      assert.doesNotThrow(() => {
        const malformed = resolveTokenFromUrl('#token=%E0%A4%A')
        assert.equal(malformed, '%E0%A4%A')
      })
    })

    it('should reject query-string tokens completely to prevent log leakage (DEC-003)', () => {
      assert.equal(resolveTokenFromUrl(''), null)
      assert.equal(resolveTokenFromUrl('?token=legacy_token'), null)
      assert.equal(resolveTokenFromUrl('', '?token=legacy_token'), null)
    })

    it('should return null when token is missing or empty', () => {
      assert.equal(resolveTokenFromUrl(''), null)
      assert.equal(resolveTokenFromUrl('#token='), null)
      assert.equal(resolveTokenFromUrl('#other=123'), null)
      assert.equal(resolveTokenFromUrl(undefined), null)
    })
  })

  describe('URL, Redirect & Site Origin Sanitization', () => {
    it('should block javascript: and data: URLs while allowing valid http/https URLs', () => {
      assert.equal(getSafeHttpUrl('javascript:alert(1)'), null)
      assert.equal(getSafeHttpUrl('data:text/html,<script>alert(1)</script>'), null)
      assert.equal(getSafeHttpUrl('https://user:secret@example.com/'), null)
      assert.equal(getSafeHttpUrl('https://example.com/product'), 'https://example.com/product')
      assert.equal(validateHttpUrl('javascript:alert(1)'), null)
      assert.equal(normalizeHttpUrl('example.com/item'), 'https://example.com/item')
    })

    it('should enforce strict same-origin relative redirect allowlist', () => {
      assert.equal(getSafeNextPath('/dashboard/addresses'), '/dashboard/addresses')
      assert.equal(getSafeNextPath('/dashboard?tab=1'), '/dashboard?tab=1')
      assert.equal(getSafeNextPath('//evil.com'), '/dashboard')
      assert.equal(getSafeNextPath('/\\evil.com'), '/dashboard')
      assert.equal(getSafeNextPath('https://evil.com'), '/dashboard')
      assert.equal(getSafeNextPath('/path\r\nHeader: evil'), '/dashboard')
    })

    it('should never throw on malformed NEXT_PUBLIC_SITE_URL', () => {
      const prev = process.env.NEXT_PUBLIC_SITE_URL
      process.env.NEXT_PUBLIC_SITE_URL = 'not-a-valid-url'
      try {
        assert.equal(getSafeSiteUrl().origin, 'https://wishlink.me')
      } finally {
        if (prev === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
        else process.env.NEXT_PUBLIC_SITE_URL = prev
      }
    })
  })

  describe('Global Currency & Price Parsing', () => {
    it('should correctly parse standard USD price strings', () => {
      const res = parsePriceString('$74.00')
      assert.equal(res.amount, 74.0)
      assert.equal(res.currency, 'USD')
    })

    it('should correctly parse Bangladeshi Taka with symbol or text', () => {
      const res1 = parsePriceString('৳ 2,450')
      assert.equal(res1.amount, 2450)
      assert.equal(res1.currency, 'BDT')

      const res2 = parsePriceString('BDT 890.50')
      assert.equal(res2.amount, 890.5)
      assert.equal(res2.currency, 'BDT')
    })

    it('should correctly parse European Euro with comma decimal separator', () => {
      const res = parsePriceString('€ 1.250,50')
      assert.equal(res.amount, 1250.5)
      assert.equal(res.currency, 'EUR')
    })

    it('should correctly parse Japanese Yen without decimal fraction', () => {
      const res = parsePriceString('¥15000')
      assert.equal(res.amount, 15000)
      assert.equal(res.currency, 'JPY')
    })

    it('should format currency amounts using Intl.NumberFormat', () => {
      const formattedUSD = formatCurrencyAmount(74.5, 'USD', 'en-US')
      assert.equal(formattedUSD, '$74.50')

      const formattedBDT = formatCurrencyAmount(1200, 'BDT', 'bn-BD')
      assert.ok(
        formattedBDT.includes('1,200') ||
          formattedBDT.includes('১২০০') ||
          formattedBDT.includes('BDT') ||
          formattedBDT.includes('৳')
      )

      const formattedJPY = formatCurrencyAmount(5000, 'JPY', 'ja-JP')
      assert.ok(
        formattedJPY.includes('5,000') ||
          formattedJPY.includes('￥') ||
          formattedJPY.includes('¥')
      )
    })
  })

  describe('Username Validation, UUID Guards & Reserved Handles', () => {
    it('should flag all reserved system handles case-insensitively', () => {
      for (const word of RESERVED_HANDLES) {
        assert.equal(isReservedHandle(word), true)
        assert.equal(isReservedHandle(word.toUpperCase()), true)
        assert.equal(validateHandleCandidate(word).valid, false)
      }
      assert.equal(isReservedHandle('public'), true)
    })

    it('should allow legitimate public handles and reject invalid formats', () => {
      const allowed = ['elena_vance', 'shovon05', 'artisan_crafts', 'gift_lover_99']
      for (const handle of allowed) {
        assert.equal(validateHandleCandidate(handle).valid, true)
      }

      assert.equal(validateHandleCandidate('ab').valid, false)
      assert.equal(validateHandleCandidate('user-name').valid, false)
      assert.equal(validateHandleCandidate('user_12345').valid, false)
    })

    it('should validate UUID strings and escape SQL LIKE wildcards', () => {
      assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true)
      assert.equal(isValidUuid('not-a-uuid'), false)
      assert.equal(escapeSqlLikePattern('user%_\\name'), 'user\\%\\_\\\\name')
    })
  })

  describe('Email Generation, Localization & XSS Escaping', () => {
    it('should generate English welcome email with plain-text fallback', () => {
      const email = generateWelcomeEmail({
        recipientEmail: 'elena@example.com',
        displayName: 'Elena',
        dashboardUrl: 'https://wishlink.me/dashboard',
        locale: 'en',
      })

      assert.ok(email.subject.includes('Welcome to Wishlink'))
      assert.ok(email.text.includes('Welcome to Wishlink, Elena!'))
      assert.ok(email.html.includes('https://wishlink.me/dashboard'))
    })

    it('should generate Bangla welcome email with native copy', () => {
      const email = generateWelcomeEmail({
        recipientEmail: 'tanjim@example.com',
        displayName: 'তানজিম',
        dashboardUrl: 'https://wishlink.me/dashboard',
        locale: 'bn',
      })

      assert.ok(email.subject.includes('উইশলিংকে স্বাগতম'))
      assert.ok(email.text.includes('তানজিম'))
      assert.ok(email.html.includes('অনুমতি-ভিত্তিক প্রাইভেসি প্রোটোকল'))
    })

    it('should HTML-escape unsafe displayName values in email HTML body', () => {
      const email = generateWelcomeEmail({
        recipientEmail: 'test@example.com',
        displayName: '<script>alert(1)</script>',
        dashboardUrl: 'https://wishlink.me/dashboard',
        locale: 'en',
      })

      assert.equal(email.html.includes('<script>alert(1)</script>'), false)
      assert.ok(email.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
    })

    it('should redact item titles in Surprise Mode lifecycle emails and never embed secrets', () => {
      const email = generateReservationLifecycleEmail({
        type: 'gift_reserved',
        recipientEmail: 'owner@example.com',
        actionUrl: 'https://wishlink.me/dashboard/notifications',
        itemTitle: 'Espresso Machine',
        gifterName: 'Sam',
        isSurprise: true,
      })

      assert.equal(email.html.includes('Espresso Machine'), false)
      assert.equal(email.text.includes('Espresso Machine'), false)
      assert.ok(email.html.includes('mystery gift'))
    })
  })

  describe('Production Error Sanitization', () => {
    it('should withhold raw Postgres hints and internal details in production', () => {
      const prevEnv = process.env.NODE_ENV
      process.env.NODE_ENV = 'production'
      try {
        const parsed = parseAppError(
          {
            code: '42501',
            message: 'new row violates row-level security policy for table "addresses"',
            hint: 'internal schema hint',
            details: 'secret internal details',
          },
          'Unable to complete request.'
        )
        assert.equal(parsed.code, '42501')
        assert.equal(parsed.hint, undefined)
        assert.equal(parsed.details, undefined)
        assert.equal(parsed.message.includes('addresses'), false)

        const genericDb = parseAppError(
          {
            code: '22P02',
            message: 'invalid input syntax for type uuid in private.gift_reservation_secrets',
            details: 'sensitive stack',
          },
          'Safe fallback message.'
        )
        assert.equal(genericDb.message, 'Safe fallback message.')
        assert.equal(genericDb.details, undefined)
      } finally {
        if (prevEnv === undefined) {
          delete process.env.NODE_ENV
        } else {
          process.env.NODE_ENV = prevEnv
        }
      }
    })
  })
})
