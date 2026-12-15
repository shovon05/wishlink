import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { isValidUuid } from '@/lib/username-utils'
import { sendReservationEmailIdempotent } from '@/lib/email/mailer'
import { getSafeSiteUrl } from '@/lib/url-utils'
import { DEFAULT_SHARED_FIELDS } from '@/lib/privacy'

type DecisionAction = 'approve' | 'decline' | 'revoke' | 'complete' | 'cancel'

export async function POST(
  req: Request,
  context: { params: Promise<{ reservationId: string }> }
) {
  try {
    const { reservationId } = await context.params
    if (!isValidUuid(reservationId)) {
      return NextResponse.json({ error: 'Invalid reservation ID.' }, { status: 400 })
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const body = (await req.json().catch(() => null)) as {
      action?: DecisionAction
      address_id?: string
      shared_fields?: {
        recipient_name?: boolean
        street_address?: boolean
        phone?: boolean
        delivery_notes?: boolean
      }
      duration_days?: number
    } | null

    const action = body?.action
    if (!action || !['approve', 'decline', 'revoke', 'complete', 'cancel'].includes(action)) {
      return NextResponse.json({ error: 'Invalid decision action.' }, { status: 400 })
    }

    // Capture optional gifter email before completion/decline purges it
    let gifterInfo: { gifter_email: string | null; item_title: string | null; recipient_name: string | null } | null = null
    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const { data: gData } = await supabaseAdmin.rpc('get_reservation_gifter_email', {
          p_reservation_id: reservationId,
        })
        const row = Array.isArray(gData) ? gData[0] : gData
        if (row) {
          gifterInfo = row
        }
      } catch {
        // Non-blocking
      }
    }

    if (action === 'approve') {
      if (!isValidUuid(body?.address_id)) {
        return NextResponse.json({ error: 'Valid delivery address ID is required.' }, { status: 400 })
      }
      const duration =
        typeof body?.duration_days === 'number' && Number.isFinite(body.duration_days)
          ? Math.min(30, Math.max(3, Math.round(body.duration_days)))
          : 14

      const sharedFields = {
        recipient_name: body?.shared_fields?.recipient_name ?? DEFAULT_SHARED_FIELDS.recipient_name,
        street_address: true,
        phone: body?.shared_fields?.phone ?? DEFAULT_SHARED_FIELDS.phone,
        delivery_notes: body?.shared_fields?.delivery_notes ?? DEFAULT_SHARED_FIELDS.delivery_notes,
      }

      const { error } = await supabase.rpc('approve_gift_disclosure', {
        p_reservation_id: reservationId,
        p_address_id: body.address_id,
        p_shared_fields: sharedFields,
        p_duration_days: duration,
      })

      if (error) {
        const status = (error as { code?: string }).code === '42501' ? 403 : 400
        return NextResponse.json({ error: error.message, code: error.code }, { status })
      }
    } else if (action === 'decline') {
      const { error } = await supabase.rpc('decline_gift_reservation', {
        p_reservation_id: reservationId,
      })
      if (error) {
        const status = (error as { code?: string }).code === '42501' ? 403 : 400
        return NextResponse.json({ error: error.message, code: error.code }, { status })
      }
    } else if (action === 'revoke') {
      const { error } = await supabase.rpc('revoke_gift_disclosure', {
        p_reservation_id: reservationId,
      })
      if (error) {
        const status = (error as { code?: string }).code === '42501' ? 403 : 400
        return NextResponse.json({ error: error.message, code: error.code }, { status })
      }
    } else if (action === 'complete') {
      const { error } = await supabase.rpc('complete_gift_reservation', {
        p_reservation_id: reservationId,
      })
      if (error) {
        const status = (error as { code?: string }).code === '42501' ? 403 : 400
        return NextResponse.json({ error: error.message, code: error.code }, { status })
      }
    } else if (action === 'cancel') {
      const { error } = await supabase.rpc('cancel_gift_reservation', {
        p_reservation_id: reservationId,
      })
      if (error) {
        const status = (error as { code?: string }).code === '42501' ? 403 : 400
        return NextResponse.json({ error: error.message, code: error.code }, { status })
      }
    }

    // Send safe gifter email notification if gifter provided an email
    if (gifterInfo?.gifter_email) {
      const emailTypeMap: Record<DecisionAction, 'gift_approved' | 'gift_declined' | 'gift_revoked' | 'gift_completed'> = {
        approve: 'gift_approved',
        decline: 'gift_declined',
        cancel: 'gift_declined',
        revoke: 'gift_revoked',
        complete: 'gift_completed',
      }
      const appUrl = getSafeSiteUrl().origin
      await sendReservationEmailIdempotent(reservationId, user.id, {
        type: emailTypeMap[action],
        recipientEmail: gifterInfo.gifter_email,
        actionUrl: `${appUrl}/reservations/${reservationId}`,
        itemTitle: gifterInfo.item_title || 'your reserved gift',
        recipientName: gifterInfo.recipient_name || 'the recipient',
      }).catch(() => undefined)
    }

    return NextResponse.json({ success: true }, { status: 200 })
  } catch {
    return NextResponse.json(
      { error: 'Unable to process reservation decision.' },
      { status: 500 }
    )
  }
}
