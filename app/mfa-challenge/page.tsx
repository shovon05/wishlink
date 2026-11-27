'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import ThemeToggle from '@/components/ThemeToggle'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { ShieldCheck, Loader2, ArrowLeft } from 'lucide-react'

function getSafeNextPath(rawNext: string | null): string {
  if (rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\')) {
    return rawNext
  }
  return '/dashboard'
}

function MfaChallengeContent() {
  const supabase = createClient()
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = getSafeNextPath(searchParams.get('next'))

  const [factorId, setFactorId] = useState('')
  const [code, setCode] = useState('')
  const [errorState, setErrorState] = useState<unknown>(null)
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.replace(`/login?next=${encodeURIComponent(nextPath)}`)
        return
      }

      const { data, error: listError } = await supabase.auth.mfa.listFactors()
      const factor = data?.totp?.find((f) => f.status === 'verified')

      if (listError || !factor) {
        router.replace(nextPath)
        return
      }

      setFactorId(factor.id)
      setReady(true)
    }
    init()
  }, [supabase, router, nextPath])

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (code.length !== 6 || loading) return

    setLoading(true)
    setErrorState(null)

    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId })
      if (challengeError) throw challengeError

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code,
      })
      if (verifyError) throw verifyError

      router.replace(nextPath)
      router.refresh()
    } catch {
      setErrorState(new Error('Incorrect verification code. Please check your authenticator app and try again.'))
      setCode('')
      setLoading(false)
    }
  }

  if (!ready) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center bg-cotton text-slate-muted gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-ink" />
        <span className="text-xs">Preparing security challenge...</span>
      </main>
    )
  }

  return (
    <main className="min-h-screen flex flex-col justify-between items-center bg-cotton px-4 py-8 sm:py-12">
      <header className="w-full max-w-sm flex items-center justify-between">
        <Link
          href="/?home=1"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-2.5 py-2 rounded-full hover:bg-parchment-light min-h-[38px]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Wishlink Home</span>
        </Link>
        <ThemeToggle />
      </header>

      <div className="w-full max-w-sm my-auto paper-tag rounded-3xl p-6 sm:p-8 space-y-6 border border-parchment md-elevation-2">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-spruce-light border border-spruce/30 flex items-center justify-center mx-auto text-spruce shadow-2xs">
            <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-ink">
            Two-Factor Challenge
          </h1>
          <p className="text-xs text-slate-muted leading-relaxed">
            Enter the 6-digit verification code from your authenticator application (Google Authenticator, 1Password, or Authy).
          </p>
        </div>

        {Boolean(errorState) && (
          <MaterialErrorBanner
            error={errorState}
            onDismiss={() => setErrorState(null)}
            fallbackMessage="Verification could not be completed."
          />
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="000000"
              aria-label="6-digit authenticator verification code"
              className="w-full text-center text-3xl font-mono tracking-[0.4em] py-3.5 border border-parchment rounded-2xl bg-surface-paper text-ink placeholder:text-slate-muted/30 focus:outline-none focus:border-caramel shadow-2xs transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={code.length !== 6 || loading}
            className="w-full inline-flex items-center justify-center gap-2 posh-button-primary active:scale-98 disabled:opacity-50 py-3.5 rounded-xl text-sm font-semibold transition-all shadow-xs cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <span>Verify &amp; Continue</span>
            )}
          </button>
        </form>

        <form action="/auth/signout" method="post" className="text-center pt-2 border-t border-parchment">
          <button
            type="submit"
            className="text-xs font-medium text-slate-muted hover:text-ink transition-colors cursor-pointer"
          >
            Sign out of this session
          </button>
        </form>
      </div>

      <div className="h-6" aria-hidden="true" />
    </main>
  )
}

export default function MfaChallengePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex flex-col items-center justify-center bg-cotton text-slate-muted gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-ink" />
          <span className="text-xs">Preparing security challenge...</span>
        </main>
      }
    >
      <MfaChallengeContent />
    </Suspense>
  )
}
