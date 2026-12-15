import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { POST as webhookPost } from '../app/api/webhooks/notification-created/route.ts'
import { POST as cronPost } from '../app/api/cron/sweep-and-remind/route.ts'
import { POST as reservePost } from '../app/api/reservations/route.ts'
import { POST as markSentPost } from '../app/api/reservations/[reservationId]/sent/route.ts'

describe('API Route Security & Validation Tests', () => {
  describe('/api/webhooks/notification-created', () => {
    it('should reject requests with missing or invalid webhook secret', async () => {
      const prevSecret = process.env.WEBHOOK_SECRET
      process.env.WEBHOOK_SECRET = 'test_webhook_secret_123'
      try {
        const req = new Request('http://localhost/api/webhooks/notification-created', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-webhook-secret': 'wrong_secret' },
          body: JSON.stringify({ type: 'INSERT' }),
        })
        const res = await webhookPost(req)
        assert.equal(res.status, 401)
      } finally {
        if (prevSecret === undefined) delete process.env.WEBHOOK_SECRET
        else process.env.WEBHOOK_SECRET = prevSecret
      }
    })

    it('should ignore non-INSERT webhook payloads when authenticated', async () => {
      const prevSecret = process.env.WEBHOOK_SECRET
      process.env.WEBHOOK_SECRET = 'test_webhook_secret_123'
      try {
        const req = new Request('http://localhost/api/webhooks/notification-created', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-secret': 'test_webhook_secret_123',
          },
          body: JSON.stringify({ type: 'UPDATE', record: {} }),
        })
        const res = await webhookPost(req)
        assert.equal(res.status, 200)
      } finally {
        if (prevSecret === undefined) delete process.env.WEBHOOK_SECRET
        else process.env.WEBHOOK_SECRET = prevSecret
      }
    })

    it('should reject invalid UUIDs on gift_reserved webhooks', async () => {
      const prevSecret = process.env.WEBHOOK_SECRET
      process.env.WEBHOOK_SECRET = 'test_webhook_secret_123'
      try {
        const req = new Request('http://localhost/api/webhooks/notification-created', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-webhook-secret': 'test_webhook_secret_123',
          },
          body: JSON.stringify({
            type: 'INSERT',
            record: {
              user_id: 'not-a-uuid',
              reservation_id: 'still-not-a-uuid',
              notification_type: 'gift_reserved',
            },
          }),
        })
        const res = await webhookPost(req)
        assert.equal(res.status, 400)
      } finally {
        if (prevSecret === undefined) delete process.env.WEBHOOK_SECRET
        else process.env.WEBHOOK_SECRET = prevSecret
      }
    })
  })

  describe('/api/cron/sweep-and-remind', () => {
    it('should reject unauthenticated cron invocations', async () => {
      const prevSecret = process.env.CRON_SECRET
      process.env.CRON_SECRET = 'cron_secret_xyz'
      try {
        const req = new Request('http://localhost/api/cron/sweep-and-remind', {
          method: 'POST',
          headers: { authorization: 'Bearer invalid_token' },
        })
        const res = await cronPost(req)
        assert.equal(res.status, 401)
      } finally {
        if (prevSecret === undefined) delete process.env.CRON_SECRET
        else process.env.CRON_SECRET = prevSecret
      }
    })
  })

  describe('/api/reservations', () => {
    it('should reject invalid wishlist item UUIDs', async () => {
      const req = new Request('http://localhost/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wishlist_item_id: 'bad-id', is_anonymous: true }),
      })
      const res = await reservePost(req)
      assert.equal(res.status, 400)
    })

    it('should reject non-anonymous reservations without contact name/note', async () => {
      const req = new Request('http://localhost/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wishlist_item_id: '550e8400-e29b-41d4-a716-446655440000',
          is_anonymous: false,
          gifter_contact: '   ',
        }),
      })
      const res = await reservePost(req)
      assert.equal(res.status, 400)
    })

    it('should reject malformed gifter email addresses', async () => {
      const req = new Request('http://localhost/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wishlist_item_id: '550e8400-e29b-41d4-a716-446655440000',
          is_anonymous: true,
          gifter_email: 'not-an-email',
        }),
      })
      const res = await reservePost(req)
      assert.equal(res.status, 400)
    })
  })

  describe('/api/reservations/[reservationId]/sent', () => {
    it('should reject invalid reservation IDs and missing ticket tokens', async () => {
      const badIdRes = await markSentPost(
        new Request('http://localhost/api/reservations/bad/sent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ access_token: 'abc' }),
        }),
        { params: Promise.resolve({ reservationId: 'bad' }) }
      )
      assert.equal(badIdRes.status, 400)

      const missingTokenRes = await markSentPost(
        new Request('http://localhost/api/reservations/550e8400-e29b-41d4-a716-446655440000/sent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }),
        { params: Promise.resolve({ reservationId: '550e8400-e29b-41d4-a716-446655440000' }) }
      )
      assert.equal(missingTokenRes.status, 401)
    })
  })
})
