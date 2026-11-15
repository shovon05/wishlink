'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { 
  ShieldCheck, 
  KeyRound, 
  Plus, 
  Trash2, 
  Loader2, 
  CheckCircle2, 
  QrCode
} from 'lucide-react'
import TotpSetup from '@/components/TotpSetup'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'

interface PasskeyItem {
  id: string
  friendly_name?: string
  created_at: string
}

export default function SecurityPage() {
  const supabase = createClient()
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([])
  const [hasTotp, setHasTotp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showTotpSetup, setShowTotpSetup] = useState(false)
  const [errorMsg, setErrorMsg] = useState<unknown | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const refreshSecurityFactors = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.mfa.listFactors()
      if (error) throw error

      if (data) {
        setHasTotp(data.totp.some((f) => f.status === 'verified'))
      }

      const { data: webauthnFactors, error: webauthnErr } = await supabase.auth.mfa.listFactors()
      if (!webauthnErr && webauthnFactors) {
        const verifiedWebauthn = (webauthnFactors.all || [])
          .filter((f) => f.factor_type === 'webauthn' && f.status === 'verified')
          .map((f) => ({
            id: f.id,
            friendly_name: f.friendly_name,
            created_at: f.created_at,
          }))
        setPasskeys(verifiedWebauthn)
      }
    } catch (err) {
      setErrorMsg(err)
    }
  }, [supabase])

  useEffect(() => {
    let active = true
    const loadFactors = async () => {
      try {
        const { data, error } = await supabase.auth.mfa.listFactors()
        if (error) throw error

        if (active && data) {
          setHasTotp(data.totp.some((f) => f.status === 'verified'))
        }

        const { data: webauthnFactors, error: webauthnErr } = await supabase.auth.mfa.listFactors()
        if (active && !webauthnErr && webauthnFactors) {
          const verifiedWebauthn = (webauthnFactors.all || [])
            .filter((f) => f.factor_type === 'webauthn' && f.status === 'verified')
            .map((f) => ({
              id: f.id,
              friendly_name: f.friendly_name,
              created_at: f.created_at,
            }))
          setPasskeys(verifiedWebauthn)
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err)
        }
      }
    }
    loadFactors()
    return () => {
      active = false
    }
  }, [supabase])

  const handleAddPasskey = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setLoading(true)

    try {
      if (typeof window === 'undefined' || !window.PublicKeyCredential) {
        throw new Error('WebAuthn / Passkeys are not supported by this browser.')
      }

      const isPasskeySupported = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.()
      const isConditionalMediationSupported = await window.PublicKeyCredential.isConditionalMediationAvailable?.()

      const friendlyName = prompt('Enter a label for this passkey (e.g. Bitwarden, MacBook Touch ID, Work YubiKey):')
      if (friendlyName === null) {
        setLoading(false)
        return
      }

      const { data, error } = await supabase.auth.mfa.webauthn.enroll({
        friendlyName: friendlyName.trim() || 'Bitwarden Passkey',
      })

      if (error) {
        let enhancedMsg = error.message
        if (error.message.includes('WebAuthn is not supported') && (isPasskeySupported || isConditionalMediationSupported)) {
          enhancedMsg = 'Passkey WebAuthn initialization failed. Ensure your browser is allowed to access your authenticator.'
        }
        throw new Error(enhancedMsg)
      }

      if (data) {
        setSuccessMsg('Passkey enrolled successfully!')
        await refreshSecurityFactors()
      }
    } catch (err) {
      setErrorMsg(err)
    } finally {
      setLoading(false)
    }
  }

  const handleRemovePasskey = async (factorId: string) => {
    if (!window.confirm('Are you sure you want to delete this passkey?')) return

    setErrorMsg(null)
    setSuccessMsg(null)
    setLoading(true)

    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId })
      if (error) throw error

      setSuccessMsg('Passkey deleted.')
      await refreshSecurityFactors()
    } catch (err) {
      setErrorMsg(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-8 max-w-3xl transition-colors">
      
      {/* Title */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink dark:text-stone-100 tracking-tight">
          Security & Access Keys
        </h1>
        <p className="text-xs sm:text-sm text-slate-muted dark:text-stone-400 mt-1 leading-relaxed">
          Manage your passwordless passkeys (Bitwarden, 1Password, Touch ID) and Authenticator app 2FA.
        </p>
      </div>

      {Boolean(errorMsg) && (
        <MaterialErrorBanner
          error={errorMsg}
          onDismiss={() => setErrorMsg(null)}
          onRetry={handleAddPasskey}
          fallbackMessage="A security configuration error occurred."
        />
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-spruce-light dark:bg-[#14261E] border border-spruce/30 text-spruce dark:text-[#8BBB93] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 1. Passkey Section */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 border border-parchment dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-serif font-bold text-ink dark:text-stone-100 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-caramel stroke-[2.2]" />
              <span>Passkeys & Biometrics</span>
            </h2>
            <p className="text-xs text-slate-muted dark:text-stone-400 mt-1 leading-relaxed">
              Sign in with Bitwarden, 1Password, Touch ID, Face ID, Windows Hello, or a security key without typing a password.
            </p>
          </div>

          <button
            onClick={handleAddPasskey}
            disabled={loading}
            type="button"
            className="posh-button-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-xs active:scale-98 transition-all min-h-[40px] shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Prompting...</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add New Passkey</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-2 pt-3 border-t border-parchment dark:border-stone-800">
          <span className="text-[11px] font-semibold text-slate-muted dark:text-stone-400 block">
            Enrolled Hardware & Password Manager Keys
          </span>

          {passkeys.length === 0 ? (
            <p className="text-xs text-slate-muted dark:text-stone-400 bg-parchment-light/40 dark:bg-stone-800/40 p-4 rounded-2xl border border-parchment dark:border-stone-800 leading-relaxed">
              No passkeys enrolled on this account yet. Click <strong>Add New Passkey</strong> above to save a passkey in your password manager (like Bitwarden) or device biometrics.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {passkeys.map((pk) => (
                <li
                  key={pk.id}
                  className="flex justify-between items-center bg-white dark:bg-stone-900 p-3.5 rounded-2xl border border-parchment dark:border-stone-800 shadow-2xs hover:border-caramel/30 transition-colors"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-ink dark:text-stone-100">
                      {pk.friendly_name || 'Passkey Credential'}
                    </p>
                    <p className="text-[10px] text-slate-muted dark:text-stone-500 font-mono">
                      Enrolled on {new Date(pk.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => handleRemovePasskey(pk.id)}
                    disabled={loading}
                    type="button"
                    className="p-1.5 rounded-lg text-slate-muted dark:text-stone-400 hover:text-ribbon hover:bg-ribbon-light dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                    title="Remove passkey"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 2. TOTP Two-Factor Authentication */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 border border-parchment dark:border-stone-800 bg-white dark:bg-stone-900 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-serif font-bold text-ink dark:text-stone-100 flex items-center gap-2">
              <QrCode className="w-5 h-5 text-caramel stroke-[2.2]" />
              <span>Two-Factor Authentication (TOTP App)</span>
            </h2>
            <p className="text-xs text-slate-muted dark:text-stone-400 mt-1 leading-relaxed">
              Use an authenticator application (Google Authenticator, Aegis, Bitwarden, Ente Auth) for 6-digit codes.
            </p>
          </div>

          {!hasTotp && !showTotpSetup && (
            <button
              onClick={() => setShowTotpSetup(true)}
              type="button"
              className="posh-button-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shadow-xs active:scale-98 transition-all min-h-[40px] shrink-0"
            >
              <span>Setup 2FA</span>
            </button>
          )}
        </div>

        {hasTotp && (
          <div className="flex items-center gap-2 text-xs font-semibold text-spruce dark:text-[#8BBB93] bg-spruce-light dark:bg-[#14261E] p-3.5 rounded-2xl border border-spruce/30">
            <ShieldCheck className="w-4 h-4" />
            <span>Two-Factor Authentication is currently active on your account.</span>
          </div>
        )}

        {showTotpSetup && (
          <div className="pt-2 border-t border-parchment dark:border-stone-800">
            <TotpSetup
              onComplete={() => {
                setShowTotpSetup(false)
                refreshSecurityFactors()
                setSuccessMsg('Two-Factor Authentication activated successfully!')
              }}
              onCancel={() => setShowTotpSetup(false)}
            />
          </div>
        )}
      </div>

    </div>
  )
}
