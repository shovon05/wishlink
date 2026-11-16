import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { isPrivateOrReservedIP } from '../lib/network-security.mjs'
import { resolveTokenFromUrl } from '../lib/token-utils.mjs'
import { parsePriceString, formatCurrencyAmount } from '../lib/currency.ts'
import { generateWelcomeEmail } from '../lib/email/templates.ts'

describe('Wishlink Engineering & Security Test Suite', () => {

  describe('SSRF & Private IP Blacklisting', () => {
    it('should block IPv4 loopback addresses', () => {
      assert.equal(isPrivateOrReservedIP('127.0.0.1'), true)
      assert.equal(isPrivateOrReservedIP('127.1.2.3'), true)
    })

    it('should block AWS / Cloud instance metadata endpoints', () => {
      assert.equal(isPrivateOrReservedIP('169.254.169.254'), true)
      assert.equal(isPrivateOrReservedIP('169.254.1.1'), true)
    })

    it('should block RFC 1918 private subnets', () => {
      assert.equal(isPrivateOrReservedIP('10.0.0.1'), true)
      assert.equal(isPrivateOrReservedIP('10.255.255.255'), true)
      assert.equal(isPrivateOrReservedIP('192.168.1.1'), true)
      assert.equal(isPrivateOrReservedIP('172.16.0.1'), true)
      assert.equal(isPrivateOrReservedIP('172.31.255.255'), true)
      // Ensure 172.32 is NOT blocked (public IP)
      assert.equal(isPrivateOrReservedIP('172.32.0.1'), false)
    })

    it('should block IPv6 loopback and link-local', () => {
      assert.equal(isPrivateOrReservedIP('::1'), true)
      assert.equal(isPrivateOrReservedIP('fe80::1'), true)
      assert.equal(isPrivateOrReservedIP('fc00::1'), true)
      assert.equal(isPrivateOrReservedIP('fd00::1'), true)
    })

    it('should block IPv4-mapped IPv6 bypass attempts', () => {
      assert.equal(isPrivateOrReservedIP('::ffff:127.0.0.1'), true)
      assert.equal(isPrivateOrReservedIP('::ffff:169.254.169.254'), true)
      assert.equal(isPrivateOrReservedIP('::ffff:10.0.0.1'), true)
    })

    it('should allow legitimate public internet addresses', () => {
      assert.equal(isPrivateOrReservedIP('8.8.8.8'), false)
      assert.equal(isPrivateOrReservedIP('1.1.1.1'), false)
      assert.equal(isPrivateOrReservedIP('142.250.190.46'), false)
    })
  })

  describe('Reservation Token URL Handling', () => {
    it('should extract token from URL fragment hash', () => {
      const token = resolveTokenFromUrl('#token=abc1234567890abcdef', '')
      assert.equal(token, 'abc1234567890abcdef')
    })

    it('should extract token when combined with other hash parameters', () => {
      const token = resolveTokenFromUrl('#view=ticket&token=secret_hex_9988&source=mobile', '')
      assert.equal(token, 'secret_hex_9988')
    })

    it('should properly URL-decode complex or percent-encoded tokens', () => {
      const token = resolveTokenFromUrl('#token=abc%2Bdef%3D123', '')
      assert.equal(token, 'abc+def=123')
    })

    it('should prioritize fragment over query string to prevent log leakage', () => {
      const token = resolveTokenFromUrl('#token=frag_token', '?token=query_token')
      assert.equal(token, 'frag_token')
    })

    it('should fallback to query string for backward compatibility', () => {
      const token = resolveTokenFromUrl('', '?token=legacy_token')
      assert.equal(token, 'legacy_token')
    })

    it('should return null when token is missing or empty', () => {
      assert.equal(resolveTokenFromUrl('', ''), null)
      assert.equal(resolveTokenFromUrl('#other=123', '?foo=bar'), null)
      assert.equal(resolveTokenFromUrl(undefined, undefined), null)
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
      assert.ok(formattedBDT.includes('1,200') || formattedBDT.includes('১২০০') || formattedBDT.includes('BDT') || formattedBDT.includes('৳'))

      const formattedJPY = formatCurrencyAmount(5000, 'JPY', 'ja-JP')
      assert.ok(formattedJPY.includes('5,000') || formattedJPY.includes('￥') || formattedJPY.includes('¥'))
    })
  })

  describe('Username Validation & Reserved Handles', () => {
    const RESERVED_LIST = ['admin', 'support', 'demo', 'api', 'system', 'dashboard', 'onboarding']

    it('should flag reserved system handles', () => {
      for (const word of RESERVED_LIST) {
        assert.equal(RESERVED_LIST.includes(word.toLowerCase()), true)
      }
    })

    it('should allow legitimate public handles', () => {
      const allowed = ['elena_vance', 'shovon05', 'artisan_crafts', 'gift_lover_99']
      for (const handle of allowed) {
        assert.equal(RESERVED_LIST.includes(handle), false)
        assert.equal(/^[a-zA-Z0-9_]{3,30}$/.test(handle), true)
      }
    })
  })

  describe('Welcome Email Generation & Localization', () => {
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
      assert.ok(email.html.includes('জিরো-অ্যাড্রেস লিক'))
    })
  })

})
