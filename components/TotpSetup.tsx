'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { Copy, CheckCircle2, ShieldCheck, Check, KeyRound, Loader2 } from 'lucide-react'

export default function TotpSetup({ onComplete, onCancel }: { onComplete?: () => void; onCancel?: () => void } = {}) {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [isEnrolled, setIsEnrolled] = useState(false)
  const [factorId, setFactorId] = useState('')

  // Setup states
  const [qrCode, setQrCode] = useState('')
  const [secret, setSecret] = useState('')
  const [verifyCode, setVerifyCode] = useState('')

  // UI states
  const [errorState, setErrorState] = useState<unknown>(null)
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
          const verifiedFactor = data.totp.find(f => f.status === 'verified')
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
    setSuccessMsg('')

    try {
      const challenge = await supabase.auth.mfa.challenge({ factorId })
      if (challenge.error) throw challenge.error

      const verify = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.data.id,
        code: verifyCode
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

    try {
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId })
      if (unenrollError) throw unenrollError

      setIsEnrolled(false)
      setFactorId('')
      setSuccessMsg('Two-Factor Authentication has been disabled.')
      setTimeout(() => setSuccessMsg(''), 4000)
    } catch (err) {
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
      // Fallback
    }
  }

  if (loading) {
    return (
      <div className="paper-tag rounded-3xl p-6 text-xs text-slate-muted dark:text-stone-400 bg-white dark:bg-stone-900 border border-parchment dark:border-stone-800">
        Checking Two-Factor Authentication status...
      </div>
    )
  }

  return (
    <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 bg-white dark:bg-stone-900 border border-parchment dark:border-stone-800">
      <div>
        <h2 className="text-base font-serif font-bold text-ink dark:text-stone-100 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-caramel stroke-[2.2]" />
          <span>Authenticator App (TOTP 2FA)</span>
        </h2>
        <p className="text-xs text-slate-muted dark:text-stone-400 mt-1 leading-relaxed">
          Standard RFC 6238 time-based one-time passcodes compatible with Google Authenticator, 1Password, Bitwarden, and Aegis.
        </p>
      </div>

      {Boolean(errorState) && (
        <MaterialErrorBanner
          error={errorState}
          onDismiss={() => setErrorState(null)}
          onRetry={qrCode ? handleVerify : handleEnable}
          fallbackMessage="Failed to process authenticator 2FA request."
        />
      )}

      {successMsg && (
        <div className="p-3.5 rounded-2xl bg-spruce-light dark:bg-[#14261E] border border-spruce/30 text-spruce dark:text-[#8BBB93] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {isEnrolled ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-spruce-light/40 dark:bg-[#14261E]/40 border border-spruce/30">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-spruce dark:text-[#8BBB93]" />
            <div>
              <p className="text-xs font-semibold text-spruce dark:text-[#8BBB93]">Active & Verified</p>
              <p className="text-[11px] text-slate-muted dark:text-stone-400">Your account is secured with 6-digit codes.</p>
            </div>
          </div>
          {confirmDisable ? (
            <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/40 p-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50">
              <span className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold px-1">Disable 2FA?</span>
              <button
                type="button"
                onClick={handleDisable}
                disabled={actionLoading}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer"
              >
                {actionLoading ? 'Removing...' : 'Yes, Disable'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDisable(false)}
                className="px-2 py-1 rounded-lg bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-[11px] font-semibold border border-stone-300 dark:border-stone-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDisable(true)}
              disabled={actionLoading}
              type="button"
              className="text-xs font-semibold text-ribbon hover:text-red-700 dark:hover:text-rose-400 transition-colors cursor-pointer self-start sm:self-auto"
            >
              Disable 2FA
            </button>
          )}
        </div>
      ) : qrCode ? (
        <div className="space-y-4 max-w-sm mx-auto p-5 rounded-2xl bg-parchment-light/60 dark:bg-stone-800/60 border border-parchment dark:border-stone-700/60 flex flex-col items-center">
          <p className="text-xs font-semibold text-ink dark:text-stone-200 text-center">
            Scan this QR code with your authenticator app
          </p>

          <div className="p-3 bg-white rounded-2xl border border-parchment dark:border-stone-700 shadow-2xs">
            {qrCode.startsWith('data:image') ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrCode}
                alt="Authenticator QR Code"
                className="w-[166px] h-[166px] object-contain"
              />
            ) : qrCode.startsWith('<svg') ? (
              <div
                className="w-[166px] h-[166px] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                dangerouslySetInnerHTML={{ __html: qrCode }}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`data:image/svg+xml;utf-8,${encodeURIComponent(qrCode)}`}
                alt="Authenticator QR Code"
                className="w-[166px] h-[166px] object-contain"
              />
            )}
          </div>

          <div className="w-full space-y-1">
            <span className="text-[10px] font-semibold text-slate-muted dark:text-stone-400 uppercase tracking-wider block">
              Manual Setup Key
            </span>
            <div className="flex items-center gap-2 bg-white dark:bg-stone-900 border border-parchment dark:border-stone-800 p-2 rounded-xl">
              <code className="flex-1 text-xs text-ink dark:text-stone-100 font-mono break-all">{secret}</code>
              <button
                onClick={copySecret}
                type="button"
                className="p-1.5 text-slate-muted hover:text-ink dark:text-stone-400 dark:hover:text-stone-200 bg-parchment-light dark:bg-stone-800 rounded-lg transition-colors cursor-pointer"
                title="Copy secret key"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-spruce dark:text-[#8BBB93]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="w-full space-y-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-ink dark:text-stone-200 mb-1.5 text-center">
                Enter 6-digit confirmation code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="000000"
                className="w-full text-center text-2xl font-mono tracking-[0.3em] py-2.5 border border-parchment dark:border-stone-800 rounded-xl bg-white dark:bg-stone-900 text-ink dark:text-stone-100 focus:outline-none focus:border-caramel focus:ring-1 focus:ring-caramel shadow-2xs"
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-muted hover:text-ink dark:text-stone-400 dark:hover:text-stone-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                onClick={handleVerify}
                disabled={actionLoading || verifyCode.length !== 6}
                type="button"
                className="posh-button-primary flex-1 py-2.5 rounded-xl text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-40"
              >
                {actionLoading ? 'Verifying...' : 'Verify & Activate 2FA'}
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
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generating QR Key...</span>
              </>
            ) : (
              <>
                <KeyRound className="w-3.5 h-3.5 stroke-[2.2] text-blush" />
                <span>Enable Authenticator 2FA</span>
              </>
            )}
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs font-semibold text-slate-muted hover:text-ink dark:text-stone-400 dark:hover:text-stone-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      )}
    </div>
  )
}
