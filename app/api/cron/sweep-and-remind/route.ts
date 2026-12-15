import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { sendReservationEmailIdempotent } from '@/lib/email/mailer'
import { getSafeSiteUrl } from '@/lib/url-utils'

function timingSafeEqualSecret(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false
  const digestA = crypto.createHash('sha256').update(provided).digest()
  const digestB = crypto.createHash('sha256').update(expected).digest()
  return crypto.timingSafeEqual(digestA, digestB)
}

export async function POST(req: Request) {
  try {
    const expectedSecret = process.env.CRON_SECRET || process.env.WEBHOOK_SECRET
    if (!expectedSecret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const authHeader = req.headers.get('authorization')
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
    const headerSecret = req.headers.get('x-webhook-secret')

    if (
      !timingSafeEqualSecret(bearer, expectedSecret) &&
      !timingSafeEqualSecret(headerSecret, expectedSecret)
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 1. Run expired reservation sweep via service_role
    const { data: sweptCount, error: sweepError } = await supabaseAdmin.rpc(
      'sweep_expired_reservations'
    )
    if (sweepError) {
      return NextResponse.json({ error: sweepError.message }, { status: 500 })
    }

    // 2. Dispatch 24h and 72h reminders for unapproved active reservations
    const now = Date.now()
    const h24Ago = new Date(now - 24 * 60 * 60 * 1000).toISOString()
    const h72Ago = new Date(now - 72 * 60 * 60 * 1000).toISOString()

    const { data: pendingRows } = await supabaseAdmin
      .from('gift_reservations')
      .select(
        'id, reserved_at, is_anonymous, gifter_contact, wishlist_items!inner(title, user_id)'
      )
      .eq('status', 'active')
      .is('shared_address_id', null)
      .is('address_snapshot', null)
      .lt('reserved_at', h24Ago)
      .limit(100)

    let remindersSent = 0
    const appUrl = getSafeSiteUrl().origin

    if (Array.isArray(pendingRows)) {
      for (const row of pendingRows) {
        const wi = row.wishlist_items as unknown as { title: string | null; user_id: string } | null
        if (!wi?.user_id) continue

        const reminderType =
          row.reserved_at <= h72Ago ? 'pending_reminder_72h' : 'pending_reminder_24h'

        const [{ data: ownerUser }, { data: profile }] = await Promise.all([
          supabaseAdmin.auth.admin.getUserById(wi.user_id),
          supabaseAdmin
            .from('profiles')
            .select('surprise_mode')
            .eq('id', wi.user_id)
            .maybeSingle(),
        ])

        if (!ownerUser?.user?.email) continue

        const res = await sendReservationEmailIdempotent(row.id, wi.user_id, {
          type: reminderType,
          recipientEmail: ownerUser.user.email,
          actionUrl: `${appUrl}/dashboard/notifications`,
          itemTitle: wi.title || 'a wishlist gift',
          gifterName: row.is_anonymous ? 'Someone' : row.gifter_contact?.trim() || 'Someone',
          isSurprise: Boolean(profile?.surprise_mode),
        })

        if (res.sent) remindersSent++
      }
    }

    return NextResponse.json(
      {
        success: true,
        swept: typeof sweptCount === 'number' ? sweptCount : 0,
        remindersSent,
      },
      { status: 200 }
    )
  } catch {
    return NextResponse.json({ error: 'Cron execution failed.' }, { status: 500 })
  }
}
