import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { Resend } from 'resend'

// ইমেইল HTML-এ ইউজারের দেওয়া টেক্সট বসানোর আগে escape করা (HTML injection ঠেকাতে)
function escapeHtml(str: string) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function POST(req: Request) {
  try {
    // ১. সিক্রেট হেডার ভেরিফাই করা (অননুমোদিত রিকোয়েস্ট ব্লক করতে)
    const secret = req.headers.get('x-webhook-secret')
    if (secret !== process.env.WEBHOOK_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await req.json()

    // শুধুমাত্র INSERT ইভেন্টের জন্য কাজ করবে
    if (payload.type !== 'INSERT') {
      return NextResponse.json({ message: 'Ignored non-insert event' }, { status: 200 })
    }

    const { user_id, reservation_id, notification_type } = payload.record

    if (notification_type !== 'gift_reserved') {
      return NextResponse.json({ message: 'Ignored non-gift notification' }, { status: 200 })
    }

    // ২. Service Role Client দিয়ে Owner-এর ইমেইল বের করা (auth.users থেকে) ও Surprise Mode যাচাই
    const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(user_id)
    if (userError || !userData?.user?.email) {
      throw new Error('User email not found')
    }

    const { data: userProfile } = await supabaseAdmin
      .from('profiles')
      .select('surprise_mode')
      .eq('id', user_id)
      .maybeSingle()

    // ৩. Reservation এবং Wishlist Item-এর তথ্য বের করা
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
    const itemTitle = isSurprise ? 'a mystery gift' : escapeHtml(String(rawTitle))
    const gifterName = reservationData.is_anonymous ? 'Someone' : escapeHtml(String(reservationData.gifter_contact || 'Someone'))

    const appUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://wishlink.me'
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'Wishlink <notifications@wishlink.me>'
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { error: emailError } = await resend.emails.send({
      from: fromEmail,
      to: userData.user.email,
      subject: 'Someone reserved a gift on your Wishlink! 🎁',
      text: `Great news! ${gifterName} just reserved ${isSurprise ? 'a gift' : `"${rawTitle}"`} from your wishlist! Visit your dashboard to approve delivery directions: ${appUrl}/dashboard/notifications`,
      html: `
        <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 560px; margin: 0 auto; color: #1E1B18; padding: 24px; background: #FFFFFF; border-radius: 20px; border: 1px solid #E6E0D6;">
          <h2 style="font-family: Georgia, serif; font-size: 20px; margin-top: 0;">Great news! 🎉</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #4B463E;">
            <strong>${gifterName}</strong> just reserved <strong>${isSurprise ? 'a mystery gift' : `"${itemTitle}"`}</strong> from your wishlist!
          </p>
          <p style="font-size: 13px; color: #6E675F; line-height: 1.5;">
            ${isSurprise ? 'Surprise Mode is active on your registry, so the item name stays secret until unboxing.' : 'They are requesting delivery directions so they can ship the gift.'}
          </p>
          <div style="margin-top: 24px;">
            <a href="${appUrl}/dashboard/notifications"
               style="background-color: #1E1B18; color: #FFFFFF; padding: 12px 24px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 13px; display: inline-block;">
              View Request & Select Address
            </a>
          </div>
          <hr style="border: none; border-top: 1px solid #E6E0D6; margin: 24px 0;">
          <p style="font-size: 11px; color: #8C8273; margin: 0;">
            © Wishlink · Zero-address leak privacy guarantee
          </p>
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
