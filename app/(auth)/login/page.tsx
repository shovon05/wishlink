'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import ThemeToggle from '@/components/ThemeToggle'
import { Gift, Lock, ArrowLeft, Fingerprint, Sparkles, Mail, CheckCircle2, Loader2 } from 'lucide-react'

function getSafeNextPath(rawNext: string | null): string {
  if (rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\')) {
    return rawNext
  }
  return '/dashboard'
}

function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createClient()

  const nextPath = getSafeNextPath(searchParams.get('next'))
  const authErrorParam = searchParams.get('error')

  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin')
  const [loadingGoogle, setLoadingGoogle] = useState(false)
  const [loadingPasskey, setLoadingPasskey] = useState(false)
  const [loadingEmail, setLoadingEmail] = useState(false)
  const [email, setEmail] = useState('')
  const [emailSent, setEmailSent] = useState(false)
  const [errorMsg, setErrorMsg] = useState<unknown>(() =>
    authErrorParam === 'auth_callback_failed'
      ? new Error('Sign-in link verification failed or expired. Please request a fresh sign-in link.')
      : null
  )

  useEffect(() => {
    let ignore = false
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!ignore && user) {
        router.replace(nextPath)
      }
    })
    return () => {
      ignore = true
    }
  }, [router, supabase, nextPath])

  const handleGoogleLogin = async () => {
    setErrorMsg(null)
    setLoadingGoogle(true)
    try {
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl,
        },
      })
      if (error) {
        setErrorMsg(error)
        setLoadingGoogle(false)
      }
    } catch (err) {
      setErrorMsg(err)
      setLoadingGoogle(false)
    }
  }

  const handlePasskeyLogin = async () => {
    setErrorMsg(null)
    setLoadingPasskey(true)

    try {
      if (typeof window === 'undefined' || !window.PublicKeyCredential) {
        throw new Error('Your browser or device does not currently support Passkey authentication.')
      }

      // Supabase Passwordless Passkey Login
      const { data, error } = await supabase.auth.signInWithPasskey()

      if (error) {
        setErrorMsg(error)
        return
      }

      if (data?.session) {
        router.push(nextPath)
      }
    } catch (err) {
      setErrorMsg(err)
    } finally {
      setLoadingPasskey(false)
    }
  }

  const handleEmailMagicLink = async (e: React.FormEvent) => {
    e.preventDefault()
    const sanitizedEmail = email.trim().toLowerCase()

    if (!sanitizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sanitizedEmail)) {
      setErrorMsg(new Error('Please provide a valid email address.'))
      return
    }

    setErrorMsg(null)
    setLoadingEmail(true)

    try {
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
      const { error } = await supabase.auth.signInWithOtp({
        email: sanitizedEmail,
        options: {
          emailRedirectTo: callbackUrl,
        },
      })

      if (error) {
        setErrorMsg(error)
        return
      }

      setEmailSent(true)
    } catch (err) {
      setErrorMsg(err)
    } finally {
      setLoadingEmail(false)
    }
  }

  return (
    <main className="min-h-screen bg-cotton flex flex-col justify-between items-center px-4 py-8 sm:py-12 relative overflow-hidden transition-colors selection:bg-blush/40 selection:text-ink">
      {/* Subtle coastal ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[360px] bg-gradient-to-b from-blush/20 dark:from-blush/10 via-parchment/20 to-transparent blur-3xl opacity-70"
      />

      {/* Top Header / Back Link & Theme Toggle */}
      <header className="w-full max-w-md flex items-center justify-between z-10">
        <Link
          href="/?home=1"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-2 rounded-full hover:bg-parchment-light border border-transparent hover:border-parchment min-h-[40px]"
        >
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" />
          <span>Return to Wishlink</span>
        </Link>

        <ThemeToggle />
      </header>

      {/* Main Auth Container */}
      <div className="w-full max-w-md my-auto py-6 z-10">
        <div className="paper-tag rounded-3xl p-6 sm:p-9 space-y-7 relative border border-parchment md-elevation-2">

          {/* Crest & Emblem */}
          <div className="text-center space-y-3">
            <div className="inline-flex relative">
              <div className="w-14 h-14 rounded-2xl bg-[#233C4B] text-[#FAC846] flex items-center justify-center mx-auto shadow-md border border-caramel/30">
                <Gift className="w-7 h-7 stroke-[2]" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#FF7D2D] text-[#142530] flex items-center justify-center shadow-xs border border-surface-paper">
                <Sparkles className="w-2.5 h-2.5" />
              </div>
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
                {activeTab === 'signin' ? 'Welcome Back' : 'Create Your Wishlink'}
              </h1>
              <p className="text-xs text-slate-muted leading-relaxed max-w-xs mx-auto">
                {activeTab === 'signin'
                  ? 'Access your private wishlist registry and gift approval dashboard.'
                  : 'Claim your unique handle and curate wishlist items from any store worldwide.'}
              </p>
            </div>
          </div>

          {/* Segmented Auth Selector */}
          <div
            role="tablist"
            aria-label="Authentication Options"
            className="grid grid-cols-2 p-1 rounded-2xl bg-parchment-light border border-parchment text-xs font-semibold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signin'}
              onClick={() => { setActiveTab('signin'); setErrorMsg(null); setEmailSent(false) }}
              className={`py-2 px-3 rounded-xl transition-all cursor-pointer text-center min-h-[40px] ${
                activeTab === 'signin'
                  ? 'bg-surface-paper text-ink shadow-xs font-bold border border-parchment'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'signup'}
              onClick={() => { setActiveTab('signup'); setErrorMsg(null); setEmailSent(false) }}
              className={`py-2 px-3 rounded-xl transition-all cursor-pointer text-center min-h-[40px] ${
                activeTab === 'signup'
                  ? 'bg-surface-paper text-ink shadow-xs font-bold border border-parchment'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              Register
            </button>
          </div>

          {/* Error Banner with Material diagnostics */}
          {Boolean(errorMsg) && (
            <MaterialErrorBanner
              error={errorMsg}
              onDismiss={() => setErrorMsg(null)}
              onRetry={activeTab === 'signin' ? handlePasskeyLogin : undefined}
              fallbackMessage="Authentication could not be completed."
            />
          )}

          {/* Email Magic Link Sent Feedback */}
          {emailSent ? (
            <div className="p-5 rounded-2xl bg-spruce-light border border-spruce/30 text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-spruce text-cotton flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-serif font-bold text-ink">
                  Secure sign-in link dispatched
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed max-w-xs mx-auto">
                  We sent an encrypted sign-in link to <strong className="text-ink">{email}</strong>. Check your inbox and click the link to continue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailSent(false)}
                className="text-xs font-semibold text-caramel hover:text-ink underline pt-1 cursor-pointer"
              >
                Use another method or re-enter email
              </button>
            </div>
          ) : (
            /* Authentication Actions */
            <div className="space-y-3.5">
              {/* Passkey sign-in applies only to existing accounts with registered passkeys */}
              {activeTab === 'signin' ? (
                <button
                  onClick={handlePasskeyLogin}
                  disabled={loadingGoogle || loadingPasskey || loadingEmail}
                  type="button"
                  className="posh-button-primary w-full flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-2xl text-sm font-semibold active:scale-98 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel min-h-[48px] shadow-sm"
                >
                  <Fingerprint className="w-5 h-5 text-[#FAC846] dark:text-[#101D25] stroke-[2.2]" />
                  <span>
                    {loadingPasskey ? 'Waiting for Authenticator...' : 'Sign in with Passkey / Biometrics'}
                  </span>
                </button>
              ) : (
                <div className="p-3 rounded-2xl bg-parchment-light/70 border border-parchment text-[11px] text-slate-muted flex items-start gap-2 leading-relaxed">
                  <Fingerprint className="w-4 h-4 text-caramel shrink-0 mt-0.5" />
                  <span>
                    Create your account with Google or an encrypted Email Link first &mdash; add Passkeys &amp; 2FA afterward in Security Settings.
                  </span>
                </div>
              )}

              {/* Google OAuth Button */}
              <button
                onClick={handleGoogleLogin}
                disabled={loadingGoogle || loadingPasskey || loadingEmail}
                type="button"
                className="w-full flex items-center justify-center gap-3 bg-surface-paper border border-parchment hover:border-caramel text-ink px-5 py-3.5 rounded-2xl text-sm font-semibold hover:bg-parchment-light disabled:opacity-50 transition-all md-elevation-1 cursor-pointer active:scale-98 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-caramel min-h-[48px]"
              >
                <svg width="18" height="18" viewBox="0 0 48 48" className="shrink-0" aria-hidden="true">
                  <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.5 6.1 29.5 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
                  <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 15.1 18.9 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                  <path fill="#4CAF50" d="M24 44c5.4 0 10.3-2.1 14-5.5l-6.5-5.4C29.5 34.9 26.9 36 24 36c-5.3 0-9.7-3.4-11.3-8H6v6.1C9.7 39.7 16.3 44 24 44z" />
                  <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.3 5.7l6.5 5.4C40.9 36.6 44 30.9 44 24c0-1.3-.1-2.7-.4-3.5z" />
                </svg>
                <span>
                  {loadingGoogle
                    ? 'Connecting with Google...'
                    : activeTab === 'signin' ? 'Continue with Google' : 'Sign Up with Google'}
                </span>
              </button>

              {/* Divider */}
              <div className="relative py-1.5 flex items-center justify-center">
                <div className="w-full border-t border-parchment" />
                <span className="bg-surface-paper px-3 text-[10px] font-semibold text-caramel uppercase tracking-widest font-mono">
                  or {activeTab === 'signin' ? 'sign in' : 'register'} with email link
                </span>
              </div>

              {/* Email Magic Link Form */}
              <form onSubmit={handleEmailMagicLink} className="space-y-2.5">
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-caramel pointer-events-none" />
                  <input
                    type="email"
                    required
                    placeholder="Enter your personal email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loadingEmail || loadingGoogle || loadingPasskey}
                    className="w-full pl-10 pr-4 py-3 bg-surface-paper border border-parchment rounded-2xl text-xs sm:text-sm text-ink placeholder:text-slate-muted/60 focus:outline-none focus:border-caramel focus:ring-1 focus:ring-caramel min-h-[44px]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loadingEmail || !email.trim()}
                  className="w-full flex items-center justify-center gap-2 bg-parchment-light hover:bg-parchment text-ink border border-parchment px-4 py-2.5 rounded-2xl text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer min-h-[42px]"
                >
                  {loadingEmail ? (
                    <Loader2 className="w-4 h-4 animate-spin text-caramel" />
                  ) : (
                    <Mail className="w-3.5 h-3.5 text-caramel" />
                  )}
                  <span>
                    {loadingEmail ? 'Sending Secure Link...' : activeTab === 'signin' ? 'Send Sign-In Link' : 'Send Registration Link'}
                  </span>
                </button>
              </form>
            </div>
          )}

          {/* Privacy Guarantee Seal */}
          <div className="pt-2 border-t border-parchment/60 flex items-center justify-center gap-2 text-[11px] text-slate-muted">
            <Lock className="w-3.5 h-3.5 text-caramel shrink-0" />
            <span>Encrypted zero-password authentication</span>
          </div>
        </div>

        {/* Footnote reassurance */}
        <p className="mt-6 text-center text-xs text-slate-muted">
          By signing in, you agree to our{' '}
          <Link href="/terms" className="text-ink hover:underline font-medium">Terms</Link>
          {' '}and{' '}
          <Link href="/privacy" className="text-ink hover:underline font-medium">Privacy Policy</Link>.
        </p>
      </div>

      {/* Footer Branding */}
      <footer className="w-full max-w-md text-center py-4 text-[11px] text-slate-muted">
        <span>Wishlink &middot; Privacy-First Universal Registry</span>
      </footer>
    </main>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen flex flex-col items-center justify-center bg-cotton text-slate-muted gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-ink" />
          <span className="text-xs">Loading authentication...</span>
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  )
}
