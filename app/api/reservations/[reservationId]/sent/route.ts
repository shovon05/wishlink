import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isValidUuid } from '@/lib/username-utils'
import { sendReservationEmailIdempotent } from '@/lib/email/mailer'
import { getSafeSiteUrl } from '@/lib/url-utils'

export async function POST(
  req: Request,
  context: { params: Promise<{ reservationId: string }> }
) {
  try {
    const { reservationId } = await context.params
    if (!isValidUuid(reservationId)) {
      return NextResponse.json({ error: 'Invalid reservation ID.' }, { status: 400 })
    }

    const body = (await req.json().catch(() => null)) as {
      access_token?: string
      sent_note?: string | null
    } | null

    const token = typeof body?.access_token === 'string' ? body.access_token.trim() : ''
    if (!token) {
      return NextResponse.json({ error: 'Ticket access token is required.' }, { status: 401 })
    }

    const sentNote =
      typeof body?.sent_note === 'string' && body.sent_note.trim()
        ? body.sent_note.trim().slice(0, 300)
        : null

    const { data, error: rpcError } = await supabaseAdmin.rpc('mark_gift_sent', {
      p_reservation_id: reservationId,
      p_access_token: token,
      p_sent_note: sentNote,
    })

    if (rpcError) {
      const code = (rpcError as { code?: string }).code
      const status = code === '42501' ? 403 : code === '55000' ? 409 : 400
      return NextResponse.json(
        { error: rpcError.message || 'Unable to mark gift as sent.' },
        { status }
      )
    }

    const row = Array.isArray(data) ? data[0] : data
    if (row?.owner_id) {
      try {
        const [{ data: ownerUser }, { data: profile }] = await Promise.all([
          supabaseAdmin.auth.admin.getUserById(row.owner_id),
          supabaseAdmin
            .from('profiles')
            .select('surprise_mode')
            .eq('id', row.owner_id)
            .maybeSingle(),
        ])

        if (ownerUser?.user?.email) {
          const appUrl = getSafeSiteUrl().origin
          await sendReservationEmailIdempotent(reservationId, row.owner_id, {
            type: 'gift_sent',
            recipientEmail: ownerUser.user.email,
            actionUrl: `${appUrl}/dashboard/notifications`,
            itemTitle: row.item_title || 'a gift',
            gifterName: 'Your gifter',
            isSurprise: Boolean(profile?.surprise_mode),
          })
        }
      } catch {
        // Non-blocking email alert
      }
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch {
    return NextResponse.json(
      { error: 'Unable to update gift dispatch status.' },
      { status: 500 }
    )
  }
}
