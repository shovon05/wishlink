import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const body = (await req.json().catch(() => null)) as { confirmation?: string } | null
    if (!body || body.confirmation?.trim().toUpperCase() !== 'DELETE') {
      return NextResponse.json(
        { error: 'Please type DELETE to confirm permanent account deletion.' },
        { status: 400 }
      )
    }

    // Require AAL2 if user has verified MFA factors
    const [{ data: factors }, { data: aalData }] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ])
    const hasVerifiedMfa = Boolean(factors?.totp?.some((f) => f.status === 'verified'))
    if (hasVerifiedMfa && aalData?.currentLevel !== 'aal2') {
      return NextResponse.json(
        {
          error: 'Two-factor verification (AAL2) is required before deleting your account.',
          code: '42501',
        },
        { status: 403 }
      )
    }

    const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(user.id)
    if (deleteErr) {
      return NextResponse.json(
        { error: deleteErr.message || 'Unable to delete account.' },
        { status: 500 }
      )
    }

    await supabase.auth.signOut().catch(() => undefined)
    return NextResponse.json({ success: true }, { status: 200 })
  } catch {
    return NextResponse.json({ error: 'Account deletion failed.' }, { status: 500 })
  }
}
