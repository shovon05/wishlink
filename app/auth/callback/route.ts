import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { sendWelcomeEmailIdempotent } from '@/lib/email/mailer'
import { getSafeNextPath } from '@/lib/url-utils'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = getSafeNextPath(searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { data: sessionData, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && sessionData?.user) {
      const user = sessionData.user
      const meta = user.user_metadata || {}
      const avatar = meta.avatar_url || meta.picture || null
      const fullName = meta.full_name || meta.name || null

      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('pet_name, preferred_locale')
        .eq('id', user.id)
        .maybeSingle()

      const acceptLanguage = request.headers.get('accept-language')?.toLowerCase() || ''
      const inferredLocale: 'en' | 'bn' =
        existingProfile?.preferred_locale === 'bn'
          ? 'bn'
          : acceptLanguage.startsWith('bn') || acceptLanguage.includes(',bn')
          ? 'bn'
          : 'en'

      if (avatar || fullName || (!existingProfile?.preferred_locale && inferredLocale === 'bn')) {
        try {
          const updatePayload: Record<string, string> = {}
          if (avatar) updatePayload.avatar_url = avatar
          if (!existingProfile?.pet_name && fullName) {
            updatePayload.pet_name = String(fullName).slice(0, 80)
          }
          if (existingProfile?.preferred_locale !== 'bn' && inferredLocale === 'bn') {
            updatePayload.preferred_locale = 'bn'
          }

          if (Object.keys(updatePayload).length > 0) {
            await supabase.from('profiles').update(updatePayload).eq('id', user.id)
          }
        } catch (syncErr) {
          console.warn('OAuth profile sync notice:', syncErr)
        }
      }

      if (user.email) {
        try {
          await sendWelcomeEmailIdempotent(user.id, {
            recipientEmail: user.email,
            displayName: fullName,
            dashboardUrl: `${origin}/dashboard`,
            locale: inferredLocale,
          })
        } catch (emailErr) {
          console.warn('Welcome email delivery attempt notice:', emailErr)
        }
      }

      return NextResponse.redirect(`${origin}${next}`)
    }
    console.error('OAuth callback error:', error?.message)
  } else {
    console.error('OAuth callback: no code param received')
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`)
}
