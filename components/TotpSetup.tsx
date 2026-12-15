'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { Copy, CheckCircle2, ShieldCheck, Check, KeyRound, Loader2 } from 'lucide-react'

export default function TotpSetup({
  onComplete,
  onDisable,
  onCancel,
}: { onComplete?: () => void; onDisable?: () => void; onCancel?: () => void } = {}) {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [isEnrolled, setIsEnrolled] = useState(false)
  const [factorId, setFactorId] = useState('')

  const [qrCode, setQrCode] = useState('')
  const [secret, setSecret] = useState('')
  const [verifyCode, setVerifyCode] = useState('')

  const [errorState, setErrorState] = useState<unknown>(null)
  const [needsAal2, setNeedsAal2] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [confirmDisable, setConfirmDisable] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let ignore = false
    const init = async () => {
      try {
        const { data } = await supabase.auth.mfa.listFactors()
        if (!ignore && data && data.totp.length > 0) {
          const verifiedFactor = data.totp.find((f) => f.status === 'verified')
          if (verifiedFactor) {
            setIsEnrolled(true)
            setFactorId(verifiedFactor.id)
          }
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }
    init()
    return () => {
      ignore = true
    }
  }, [supabase])

  const handleEnable = async () => {
    setActionLoading(true)
    setErrorState(null)
    setNeedsAal2(false)
    try {
      const { data: existing } = await supabase.auth.mfa.listFactors()
      for (const f of existing?.all ?? []) {
        if (f.factor_type === 'totp' && f.status === 'unverified') {
          await supabase.auth.mfa.unenroll({ factorId: f.id })
        }
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
      if (enrollError) throw enrollError

      if (data) {
        setFactorId(data.id)
        setQrCode(data.totp.qr_code)
        setSecret(data.totp.secret)
      }
    } catch (err) {
      setErrorState(err)
    } finally {
      setActionLoading(false)
    }
  }

  const handleVerify = async () => {
    if (verifyCode.length !== 6) {
      setErrorState('Please enter a 6-digit verification code.')
      return
    }

    setActionLoading(true)
    setErrorState(null)
    setNeedsAal2(false)
    setSuccessMsg('')

    try {
      const challenge = await supabase.auth.mfa.challenge({ factorId })
      if (challenge.error) throw challenge.error

      const verify = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.data.id,
        code: verifyCode,
      })

      if (verify.error) throw verify.error

      setIsEnrolled(true)
      setSuccessMsg('Two-Factor Authentication successfully enabled.')
      if (onComplete) onComplete()
      setQrCode('')
      setSecret('')
      setVerifyCode('')
    } catch (err) {
      setErrorState(err)
    } finally {
      setActionLoading(false)
    }
  }

  const handleDisable = async () => {
    setConfirmDisable(false)
    setActionLoading(true)
    setErrorState(null)
    setNeedsAal2(false)

    try {
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId })
      if (unenrollError) throw unenrollError

      setIsEnrolled(false)
      setFactorId('')
      setSuccessMsg('Two-Factor Authentication has been disabled.')
      if (onDisable) onDisable()
      setTimeout(() => setSuccessMsg(''), 4000)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      if (/aal2|insufficient/i.test(msg)) {
        setNeedsAal2(true)
      }
      setErrorState(err)
    } finally {
      setActionLoading(false)
    }
  }

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(secret)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard fallback
    }
  }

  if (loading) {
    return (
      <div className="paper-tag rounded-3xl p-6 text-xs text-slate-muted bg-surface-paper border border-parchment">
        Checking Two-Factor Authentication status…
      </div>
    )
  }

  const qrImgSrc = qrCode.startsWith('data:image')
    ? qrCode
    : `data:image/svg+xml;utf-8,${encodeURIComponent(qrCode)}`

  return (
    <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 bg-surface-paper border border-parchment">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-serif font-bold text-ink flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-caramel stroke-[2.2]" aria-hidden="true" />
            <span>Authenticator App (TOTP 2FA)</span>
          </h3>
          <p className="text-xs text-slate-muted mt-1 leading-relaxed">
            Standard RFC 6238 time-based one-time passcodes compatible with Google Authenticator,
            1Password, Bitwarden, and Aegis.
          </p>
        </div>

        {onCancel && isEnrolled && (
          <button
            type="button"
            onClick={onCancel}
            className="text-xs font-semibold text-slate-muted hover:text-ink px-2.5 py-1 rounded-lg border border-parchment hover:bg-parchment-light transition-colors cursor-pointer shrink-0"
          >
            Close
          </button>
        )}
      </div>

      {Boolean(errorState) && (
        <div className="space-y-2">
          <MaterialErrorBanner
            error={errorState}
            onDismiss={() => {
              setErrorState(null)
              setNeedsAal2(false)
            }}
            onRetry={isEnrolled ? undefined : qrCode ? handleVerify : handleEnable}
            fallbackMessage="Failed to process authenticator 2FA request."
          />
          {needsAal2 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-center justify-between gap-3 text-xs">
              <span className="text-amber-900 dark:text-amber-200 font-medium">
                Verify your 6-digit code first to elevate your session (AAL2) before disabling 2FA.
              </span>
              <Link
                href="/mfa-challenge?next=/dashboard/security"
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0 transition-colors"
              >
                Verify 2FA Code
              </Link>
            </div>
          )}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-spruce-light border border-spruce/30 text-spruce text-xs font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      {isEnrolled ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-spruce-light/70 border border-spruce/30">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-spruce shrink-0" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-spruce">Active &amp; Verified</p>
              <p className="text-[11px] text-slate-muted">
                Your account is secured with 6-digit codes.
              </p>
            </div>
          </div>
          {confirmDisable ? (
            <div className="flex items-center gap-1.5 bg-ribbon-light p-1.5 rounded-xl border border-ribbon/35">
              <span className="text-[11px] text-ribbon font-semibold px-1">Disable 2FA?</span>
              <button
                type="button"
                onClick={handleDisable}
                disabled={actionLoading}
                className="px-2.5 py-1 rounded-lg bg-[#FF7D2D] text-[#142530] text-[11px] font-bold hover:bg-[#FF8F4A] cursor-pointer"
              >
                {actionLoading ? 'Removing…' : 'Yes, Disable'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDisable(false)}
                className="px-2 py-1 rounded-lg bg-surface-paper text-ink text-[11px] font-semibold border border-parchment cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDisable(true)}
              disabled={actionLoading}
              type="button"
              className="text-xs font-semibold text-ribbon hover:text-ribbon-hover transition-colors cursor-pointer self-start sm:self-auto"
            >
              Disable 2FA
            </button>
          )}
        </div>
      ) : qrCode ? (
        <div className="space-y-4 max-w-sm mx-auto p-5 rounded-2xl bg-parchment-light border border-parchment flex flex-col items-center">
          <p className="text-xs font-semibold text-ink text-center">
            Scan this QR code with your authenticator app
          </p>

          <div className="p-3 bg-white rounded-2xl border border-parchment shadow-2xs">
            {/* Render QR via <img> data URI instead of raw SVG DOM injection */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrImgSrc}
              alt="Authenticator QR Code"
              width={166}
              height={166}
              className="w-[166px] h-[166px] object-contain"
            />
          </div>

          <div className="w-full space-y-1">
            <span className="text-[10px] font-semibold text-slate-muted uppercase tracking-wider block">
              Manual Setup Key
            </span>
            <div className="flex items-center gap-2 bg-surface-paper border border-parchment p-2 rounded-xl">
              <code className="flex-1 text-xs text-ink font-mono break-all">{secret}</code>
              <button
                onClick={copySecret}
                type="button"
                aria-label="Copy secret key"
                className="p-1.5 text-slate-muted hover:text-ink bg-parchment-light rounded-lg transition-colors cursor-pointer"
                title="Copy secret key"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-spruce" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="w-full space-y-3 pt-2">
            <div>
              <label htmlFor="totp-verify-code" className="block text-xs font-semibold text-ink mb-1.5 text-center">
                Enter 6-digit confirmation code
              </label>
              <input
                id="totp-verify-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="000000"
                className="w-full text-center text-2xl font-mono tracking-[0.3em] py-2.5 border border-parchment rounded-xl bg-surface-paper text-ink focus:outline-none focus:border-caramel shadow-2xs"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-muted hover:text-ink transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                onClick={handleVerify}
                disabled={actionLoading || verifyCode.length !== 6}
                type="button"
                className="posh-button-primary flex-1 py-2.5 rounded-xl text-xs font-semibold transition-colors shadow-xs cursor-pointer disabled:opacity-40"
              >
                {actionLoading ? 'Verifying…' : 'Verify & Activate 2FA'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <button
            onClick={handleEnable}
            disabled={actionLoading}
            type="button"
            className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-xs"
          >
            {actionLoading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Generating QR Key…</span>
              </>
            ) : (
              <>
                <KeyRound
                  className="w-3.5 h-3.5 stroke-[2.2] text-[#FAC846] dark:text-[#142530]"
                  aria-hidden="true"
                />
                <span>Enable Authenticator 2FA</span>
              </>
            )}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-semibold text-slate-muted hover:text-ink transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  )
}
