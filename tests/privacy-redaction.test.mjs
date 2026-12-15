import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  redactPublicWishlistItem,
  filterPublicWishlistItems,
  compileFormattedAddress,
  buildAddressSnapshot,
} from '../lib/privacy.ts'

describe('Privacy Redaction, Snapshots & Architectural Invariants', () => {
  describe('Server-Side Surprise Mode & Gifted-Item Redaction', () => {
    const sampleItems = [
      {
        id: '1',
        title: 'Ceramic Pour-Over Kettle',
        image_url: 'https://example.com/kettle.jpg',
        price: '$74.00',
        price_amount: 74,
        price_currency: 'USD',
        category: 'Kitchenware & Dining',
        product_url: 'https://example.com/kettle',
        priority: 'most_wanted',
        status: 'available',
      },
      {
        id: '2',
        title: 'Secret Mechanical Keyboard',
        image_url: 'https://example.com/kb.jpg',
        price: '$199.00',
        price_amount: 199,
        price_currency: 'USD',
        category: 'Audio & Tech',
        product_url: 'https://example.com/kb',
        priority: 'normal',
        status: 'reserved',
      },
      {
        id: '3',
        title: 'Already Gifted Candle',
        image_url: 'https://example.com/candle.jpg',
        price: '$32.00',
        price_amount: 32,
        price_currency: 'USD',
        category: 'Home & Living',
        product_url: 'https://example.com/candle',
        priority: 'nice_to_have',
        status: 'gifted',
      },
    ]

    it('should omit gifted items from public catalog regardless of surprise mode', () => {
      const off = filterPublicWishlistItems(sampleItems, false)
      const on = filterPublicWishlistItems(sampleItems, true)
      assert.equal(off.length, 2)
      assert.equal(on.length, 2)
      assert.equal(off.some((i) => i.id === '3'), false)
      assert.equal(on.some((i) => i.id === '3'), false)
    })

    it('should strip title, image, price, category, and store URL from reserved items when Surprise Mode is on', () => {
      const redacted = redactPublicWishlistItem(sampleItems[1], true)
      assert.ok(redacted)
      assert.equal(redacted.title, 'Surprise Gift (Reserved)')
      assert.equal(redacted.image_url, null)
      assert.equal(redacted.price, null)
      assert.equal(redacted.price_amount, null)
      assert.equal(redacted.price_currency, null)
      assert.equal(redacted.category, 'Surprise')
      assert.equal(redacted.product_url, null)
    })

    it('should preserve available item details even when Surprise Mode is on', () => {
      const available = redactPublicWishlistItem(sampleItems[0], true)
      assert.ok(available)
      assert.equal(available.title, 'Ceramic Pour-Over Kettle')
      assert.equal(available.product_url, 'https://example.com/kettle')
    })
  })

  describe('Structured Address Snapshots & Field Toggles', () => {
    const sampleAddress = {
      label: 'Primary Residence',
      recipient_name: 'Jordan Patel',
      street_line_1: '742 Evergreen Terrace',
      street_line_2: 'Apt 4B',
      city: 'Springfield',
      region: 'OR',
      postal_code: '97477',
      country: 'United States',
      phone: '+1 555-0199',
      delivery_notes: 'Leave with concierge',
    }

    it('should omit unchecked optional fields from immutable snapshot and formatted output', () => {
      const snapshot = buildAddressSnapshot(sampleAddress, {
        recipient_name: false,
        street_address: true,
        phone: false,
        delivery_notes: false,
      })

      assert.equal(snapshot.recipient_name, null)
      assert.equal(snapshot.phone, null)
      assert.equal(snapshot.delivery_notes, null)
      assert.equal(snapshot.formatted_address.includes('Jordan Patel'), false)
      assert.equal(snapshot.formatted_address.includes('555-0199'), false)
      assert.equal(snapshot.formatted_address.includes('concierge'), false)
      assert.ok(snapshot.formatted_address.includes('742 Evergreen Terrace'))
      assert.ok(snapshot.formatted_address.includes('Springfield, OR, 97477'))
    })

    it('should include selected optional fields when enabled', () => {
      const text = compileFormattedAddress(sampleAddress, {
        recipient_name: true,
        street_address: true,
        phone: true,
        delivery_notes: true,
      })

      assert.ok(text.includes('Attn: Jordan Patel'))
      assert.ok(text.includes('Tel: +1 555-0199'))
      assert.ok(text.includes('Instructions: Leave with concierge'))
    })
  })

  describe('Canonical Migration & Security Policy Invariants', () => {
    it('should have eliminated the duplicate lib/supabase/migrations tree and added supabase/config.toml', () => {
      const root = process.cwd()
      assert.equal(fs.existsSync(path.join(root, 'lib/supabase/migrations')), false)
      assert.equal(fs.existsSync(path.join(root, 'supabase/config.toml')), true)
      assert.equal(
        fs.existsSync(path.join(root, 'supabase/migrations/009_comprehensive_security_and_lifecycle.sql')),
        true
      )
    })

    it('should fail closed on MFA timeout and preserve cookies on redirects in proxy.ts', () => {
      const proxySrc = fs.readFileSync(path.join(process.cwd(), 'proxy.ts'), 'utf-8')
      assert.ok(proxySrc.includes('mfaResult.failed || mfaResult.value?.error'))
      assert.ok(proxySrc.includes('redirectWithSessionCookies'))
    })
  })
})
