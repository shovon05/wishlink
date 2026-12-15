import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { sendReservationEmailIdempotent } from '@/lib/email/mailer'
import { isValidUuid } from '@/lib/username-utils'
import { getSafeSiteUrl } from '@/lib/url-utils'

function timingSafeEqualSecret(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false
  const digestA = crypto.createHash('sha256').update(provided).digest()
  const digestB = crypto.createHash('sha256').update(expected).digest()
  return crypto.timingSafeEqual(digestA, digestB)
}

export async function POST(req: Request) {
  try {
    const expectedSecret = process.env.WEBHOOK_SECRET
    if (!expectedSecret) {
      console.error('Webhook Error: WEBHOOK_SECRET is not configured')
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const secret = req.headers.get('x-webhook-secret')
    if (!timingSafeEqualSecret(secret, expectedSecret)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await req.json().catch(() => null)
    if (!payload || typeof payload !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
    }

    if (payload.type !== 'INSERT') {
      return NextResponse.json({ message: 'Ignored non-insert event' }, { status: 200 })
    }

    const record = payload.record as Record<string, unknown> | undefined
    const user_id = typeof record?.user_id === 'string' ? record.user_id : ''
    const reservation_id = typeof record?.reservation_id === 'string' ? record.reservation_id : ''
    const notification_type =
      typeof record?.notification_type === 'string' ? record.notification_type : ''

    if (notification_type !== 'gift_reserved' && notification_type !== 'gift_sent') {
      return NextResponse.json({ message: 'Ignored notification type' }, { status: 200 })
    }

    if (!isValidUuid(user_id) || !isValidUuid(reservation_id)) {
      return NextResponse.json({ error: 'Invalid record identifiers' }, { status: 400 })
    }

    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(user_id)
    if (userError || !userData?.user?.email) {
      return NextResponse.json({ message: 'User email unavailable; skipped' }, { status: 200 })
    }

    const { data: userProfile } = await supabaseAdmin
      .from('profiles')
      .select('surprise_mode')
      .eq('id', user_id)
      .maybeSingle()

    // Verify reservation belongs to this user_id
    const { data: reservation, error: resError } = await supabaseAdmin
      .from('gift_reservations')
      .select('is_anonymous, gifter_contact, wishlist_items!inner(title, user_id)')
      .eq('id', reservation_id)
      .eq('wishlist_items.user_id', user_id)
      .maybeSingle()

    if (resError || !reservation) {
      return NextResponse.json({ error: 'Reservation not found for user' }, { status: 404 })
    }

    const reservationData = reservation as unknown as {
      is_anonymous: boolean
      gifter_contact: string | null
      wishlist_items: { title: string | null; user_id: string } | null
    }

    const isSurprise = Boolean(userProfile?.surprise_mode)
    const rawTitle = reservationData.wishlist_items?.title || 'an item'
    const rawGifterName = reservationData.is_anonymous
      ? 'Someone'
      : String(reservationData.gifter_contact?.trim() || 'Someone')

    const appUrl = getSafeSiteUrl().origin
    const emailResult = await sendReservationEmailIdempotent(reservation_id, user_id, {
      type: notification_type,
      recipientEmail: userData.user.email,
      actionUrl: `${appUrl}/dashboard/notifications`,
      itemTitle: rawTitle,
      gifterName: rawGifterName,
      isSurprise,
    })

    if (!emailResult.sent && !emailResult.skipped) {
      console.warn('Webhook email delivery notice:', emailResult.error)
      return NextResponse.json({ error: 'Email delivery failed' }, { status: 500 })
    }

    return NextResponse.json(
      { success: true, skipped: Boolean(emailResult.skipped) },
      { status: 200 }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Webhook Error:', message)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
