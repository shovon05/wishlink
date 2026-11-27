import crypto from 'node:crypto'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { Resend } from 'resend'
import { isValidUuid } from '@/lib/username-utils'

// Escape user-provided text before inserting into HTML email markup
function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// Constant-time string comparison using SHA-256 digests so length differences do not leak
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

    if (notification_type !== 'gift_reserved') {
      return NextResponse.json({ message: 'Ignored non-gift notification' }, { status: 200 })
    }

    if (!isValidUuid(user_id) || !isValidUuid(reservation_id)) {
      return NextResponse.json({ error: 'Invalid record identifiers' }, { status: 400 })
    }

    const resendApiKey = process.env.RESEND_API_KEY
    if (!resendApiKey) {
      console.error('Webhook Error: RESEND_API_KEY is not configured')
      return NextResponse.json({ error: 'Service unavailable' }, { status: 500 })
    }

    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(user_id)
    if (userError || !userData?.user?.email) {
      throw new Error('User email not found')
    }

    const { data: userProfile } = await supabaseAdmin
      .from('profiles')
      .select('surprise_mode')
      .eq('id', user_id)
      .maybeSingle()

    const { data: reservation, error: resError } = await supabaseAdmin
      .from('gift_reservations')
      .select('is_anonymous, gifter_contact, wishlist_items(title)')
      .eq('id', reservation_id)
      .single()

    if (resError || !reservation) {
      throw new Error('Reservation not found')
    }

    const reservationData = reservation as unknown as {
      is_anonymous: boolean
      gifter_contact: string | null
      wishlist_items: { title: string | null } | null
    }

    const isSurprise = Boolean(userProfile?.surprise_mode)
    const rawTitle = reservationData.wishlist_items?.title || 'an item'
    const itemTitleHtml = isSurprise ? 'a mystery gift' : escapeHtml(String(rawTitle))
    const rawGifterName = reservationData.is_anonymous
      ? 'Someone'
      : String(reservationData.gifter_contact?.trim() || 'Someone')
    const gifterNameHtml = escapeHtml(rawGifterName)

    const appUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://wishlink.me'
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'Wishlink <notifications@wishlink.me>'
    const resend = new Resend(resendApiKey)
    const { error: emailError } = await resend.emails.send({
      from: fromEmail,
      to: userData.user.email,
      subject: 'Someone reserved a gift on your Wishlink!',
      text: `Great news! ${rawGifterName} just reserved ${isSurprise ? 'a gift' : `"${rawTitle}"`} from your wishlist! Visit your dashboard to approve delivery directions: ${appUrl}/dashboard/notifications`,
      html: `
        <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; color: #233C4B; background: #FFFFFF; border-radius: 20px; border: 1px solid #D3DFE0; overflow: hidden;">
          <div style="height: 4px; background: linear-gradient(90deg, #233C4B, #5F9B8C, #A0C382, #FAC846, #FF7D2D);"></div>
          <div style="padding: 24px;">
            <h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0; color: #233C4B;">Someone reserved a gift!</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #325062;">
              <strong>${gifterNameHtml}</strong> just reserved <strong>${isSurprise ? 'a mystery gift' : `"${itemTitleHtml}"`}</strong> from your wishlist.
            </p>
            <p style="font-size: 13px; color: #4D6978; line-height: 1.5;">
              ${isSurprise ? 'Surprise Mode is active on your registry, so the item name stays secret until unboxing.' : 'They are requesting delivery directions so they can ship the gift.'}
            </p>
            <div style="margin-top: 24px;">
              <a href="${escapeHtml(appUrl)}/dashboard/notifications"
                 style="background-color: #233C4B; color: #F6F8F7; padding: 12px 24px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 13px; display: inline-block; border: 1px solid rgba(95,155,140,0.4);">
                View Request & Select Address
              </a>
            </div>
            <hr style="border: none; border-top: 1px solid #D3DFE0; margin: 24px 0;">
            <p style="font-size: 11px; color: #4D6978; margin: 0;">
              © Wishlink · Zero-address leak privacy guarantee
            </p>
          </div>
        </div>
      `,
    })

    if (emailError) {
      throw emailError
    }

    return NextResponse.json({ success: true }, { status: 200 })

  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Webhook Error:', message)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
