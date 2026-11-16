import { Resend } from 'resend'
import { generateWelcomeEmail, WelcomeEmailParams } from './templates'
import { SupabaseClient } from '@supabase/supabase-js'

export interface SendWelcomeEmailResult {
  sent: boolean
  skipped?: boolean
  error?: string
  providerMessageId?: string
}

/**
 * Idempotently delivers a personalized welcome email to newly registered users.
 * Uses the email_events database table with a unique index on (user_id, event_type)
 * to guarantee that a user receives exactly one welcome email across all sessions and auth providers.
 */
export async function sendWelcomeEmailIdempotent(
  supabase: SupabaseClient,
  userId: string,
  params: WelcomeEmailParams
): Promise<SendWelcomeEmailResult> {
  const eventType = 'welcome_email'

  try {
    // 1. Atomically register pending email event to claim sending rights
    const { data: eventRecord, error: insertError } = await supabase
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

    // If duplicate event already exists (Postgres code 23505), skip delivery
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
      // In development or environments without Resend configured, mark as skipped
      await supabase
        .from('email_events')
        .update({
          status: 'skipped',
          error_message: 'RESEND_API_KEY environment variable is not configured.',
        })
        .eq('id', eventRecord.id)

      return { sent: false, skipped: true, error: 'RESEND_API_KEY not configured.' }
    }

    // 2. Generate localized content
    const { subject, html, text } = generateWelcomeEmail(params)

    // 3. Sender identity configured via environment variable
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
      await supabase
        .from('email_events')
        .update({
          status: 'failed',
          error_message: resendError.message,
        })
        .eq('id', eventRecord.id)

      return { sent: false, error: resendError.message }
    }

    // 4. Mark successfully sent
    const messageId = resendResult?.id
    await supabase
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
