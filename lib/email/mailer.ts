import { Resend } from 'resend'
import {
  generateWelcomeEmail,
  generateReservationLifecycleEmail,
  WelcomeEmailParams,
  ReservationLifecycleEmailParams,
} from './templates'
import { supabaseAdmin } from '@/lib/supabase/admin'

export interface SendEmailResult {
  sent: boolean
  skipped?: boolean
  error?: string
  providerMessageId?: string
}

/**
 * Idempotently delivers a personalized welcome email to newly registered users.
 * Uses supabaseAdmin to insert/update email_events (never blocked by authenticated INSERT RLS).
 */
export async function sendWelcomeEmailIdempotent(
  userId: string,
  params: WelcomeEmailParams
): Promise<SendEmailResult> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return { sent: false, skipped: true, error: 'Service role client not configured.' }
  }

  const eventType = 'welcome_email'

  try {
    const { data: eventRecord, error: insertError } = await supabaseAdmin
      .from('email_events')
      .insert({
        user_id: userId,
        event_type: eventType,
        recipient: params.recipientEmail,
        status: 'pending',
        metadata: {
          locale: params.locale || 'en',
          displayName: params.displayName || null,
        },
      })
      .select('id')
      .single()

    if (insertError) {
      if (
        insertError.code === '23505' ||
        insertError.message?.includes('duplicate key') ||
        insertError.message?.includes('unique')
      ) {
        return { sent: false, skipped: true, error: 'Welcome email already delivered for this user.' }
      }
      return { sent: false, error: insertError.message }
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      await supabaseAdmin
        .from('email_events')
        .update({
          status: 'skipped',
          error_message: 'RESEND_API_KEY environment variable is not configured.',
        })
        .eq('id', eventRecord.id)

      return { sent: false, skipped: true, error: 'RESEND_API_KEY not configured.' }
    }

    const { subject, html, text } = generateWelcomeEmail(params)
    const fromAddress = process.env.RESEND_FROM_EMAIL || 'Wishlink <hello@wishlink.me>'

    const resend = new Resend(apiKey)
    const { data: resendResult, error: resendError } = await resend.emails.send({
      from: fromAddress,
      to: params.recipientEmail,
      subject,
      html,
      text,
    })

    if (resendError) {
      await supabaseAdmin
        .from('email_events')
        .update({
          status: 'failed',
          error_message: resendError.message,
        })
        .eq('id', eventRecord.id)

      return { sent: false, error: resendError.message }
    }

    const messageId = resendResult?.id
    await supabaseAdmin
      .from('email_events')
      .update({
        status: 'sent',
        sent_at: new Date().toISOString(),
        provider_message_id: messageId || null,
      })
      .eq('id', eventRecord.id)

    return { sent: true, providerMessageId: messageId }
  } catch (err: unknown) {
    const error = err as Error
    return { sent: false, error: error?.message || 'Unexpected error during welcome email delivery.' }
  }
}

/**
 * Idempotently delivers a reservation lifecycle email (keyed by (event_type, reservation_id)).
 */
export async function sendReservationEmailIdempotent(
  reservationId: string,
  ownerUserId: string | null,
  params: ReservationLifecycleEmailParams
): Promise<SendEmailResult> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return { sent: false, skipped: true, error: 'Service role client not configured.' }
  }

  try {
    const { data: eventRecord, error: insertError } = await supabaseAdmin
      .from('email_events')
      .insert({
        user_id: ownerUserId,
        reservation_id: reservationId,
        event_type: params.type,
        recipient: params.recipientEmail,
        status: 'pending',
        metadata: {
          isSurprise: Boolean(params.isSurprise),
        },
      })
      .select('id')
      .single()

    if (insertError) {
      if (
        insertError.code === '23505' ||
        insertError.message?.includes('duplicate key') ||
        insertError.message?.includes('unique')
      ) {
        return { sent: false, skipped: true }
      }
      return { sent: false, error: insertError.message }
    }

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      await supabaseAdmin
        .from('email_events')
        .update({
          status: 'skipped',
          error_message: 'RESEND_API_KEY environment variable is not configured.',
        })
        .eq('id', eventRecord.id)

      return { sent: false, skipped: true, error: 'RESEND_API_KEY not configured.' }
    }

    const { subject, html, text } = generateReservationLifecycleEmail(params)
    const fromAddress = process.env.RESEND_FROM_EMAIL || 'Wishlink <notifications@wishlink.me>'

    const resend = new Resend(apiKey)
    const { data: resendResult, error: resendError } = await resend.emails.send({
      from: fromAddress,
      to: params.recipientEmail,
      subject,
      html,
      text,
    })

    if (resendError) {
      await supabaseAdmin
        .from('email_events')
        .update({
          status: 'failed',
          error_message: resendError.message,
        })
        .eq('id', eventRecord.id)

      return { sent: false, error: resendError.message }
    }

    const messageId = resendResult?.id
    await supabaseAdmin
      .from('email_events')
      .update({
        status: 'sent',
        sent_at: new Date().toISOString(),
        provider_message_id: messageId || null,
      })
      .eq('id', eventRecord.id)

    return { sent: true, providerMessageId: messageId }
  } catch (err: unknown) {
    const error = err as Error
    return { sent: false, error: error?.message || 'Unexpected error during email delivery.' }
  }
}
