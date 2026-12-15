'use client'

import { useState, useEffect, useCallback, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import TotpSetup from '@/components/TotpSetup'
import {
  ShieldCheck,
  QrCode,
  CheckCircle2,
  Lock,
  Smartphone,
  Fingerprint,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  Loader2,
  LogOut,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'

interface PasskeyItem {
  id: string
  friendly_name?: string
  created_at: string
  last_used_at?: string
}

function subscribeNoop() {
  return () => {}
}

function getPasskeySupportSnapshot(): boolean {
  return typeof window !== 'undefined' && Boolean(window.PublicKeyCredential)
}

function getPasskeySupportServerSnapshot(): boolean {
  return true
}

export default function SecurityPage() {
  const supabase = createClient()
  const router = useRouter()

  const passkeySupported = useSyncExternalStore(
    subscribeNoop,
    getPasskeySupportSnapshot,
    getPasskeySupportServerSnapshot
  )

  const [hasTotp, setHasTotp] = useState(false)
  const [showTotpSetup, setShowTotpSetup] = useState(false)
  const [errorMsg, setErrorMsg] = useState<unknown | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([])
  const [loadingPasskeys, setLoadingPasskeys] = useState(true)
  const [registeringPasskey, setRegisteringPasskey] = useState(false)
  const [passkeyNameInput, setPasskeyNameInput] = useState('')
  const [editingPasskeyId, setEditingPasskeyId] = useState<string | null>(null)
  const [editingPasskeyName, setEditingPasskeyName] = useState('')
  const [confirmDeletePasskeyId, setConfirmDeletePasskeyId] = useState<string | null>(null)
  const [passkeyActionId, setPasskeyActionId] = useState<string | null>(null)
  const [signingOutAll, setSigningOutAll] = useState(false)

  const refreshSecurityFactors = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.mfa.listFactors()
      if (error) throw error

      if (data?.totp) {
        setHasTotp(data.totp.some((f) => f.status === 'verified'))
      }
    } catch (err) {
      setErrorMsg(err)
    }
  }, [supabase])

  const loadPasskeys = useCallback(async () => {
    setLoadingPasskeys(true)
    try {
      const { data, error } = await supabase.auth.passkey.list()
      if (error) {
        setPasskeys([])
      } else {
        setPasskeys(data ?? [])
      }
    } catch {
      setPasskeys([])
    } finally {
      setLoadingPasskeys(false)
    }
  }, [supabase])

  useEffect(() => {
    let active = true
    const initSecurityState = async () => {
      try {
        const [{ data: factorData, error: factorError }, { data: passkeyData, error: passkeyError }] =
          await Promise.all([supabase.auth.mfa.listFactors(), supabase.auth.passkey.list()])

        if (!active) return

        if (factorError) {
          setErrorMsg(factorError)
        } else if (factorData?.totp) {
          setHasTotp(factorData.totp.some((f) => f.status === 'verified'))
        }

        if (passkeyError) {
          setPasskeys([])
        } else {
          setPasskeys(passkeyData ?? [])
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err)
        }
      } finally {
        if (active) {
          setLoadingPasskeys(false)
        }
      }
    }
    initSecurityState()
    return () => {
      active = false
    }
  }, [supabase])

  const handleRegisterPasskey = async () => {
    if (!passkeySupported) {
      setErrorMsg(new Error('Your browser or device does not support WebAuthn Passkeys.'))
      return
    }
    setErrorMsg(null)
    setSuccessMsg(null)
    setRegisteringPasskey(true)
    try {
      const { data, error } = await supabase.auth.registerPasskey()
      if (error) throw error

      const trimmedName = passkeyNameInput.trim()
      if (trimmedName && data?.id) {
        await supabase.auth.passkey.update({
          passkeyId: data.id,
          friendlyName: trimmedName,
        })
      }

      setPasskeyNameInput('')
      await loadPasskeys()
      setSuccessMsg('Passkey registered! You can now sign in with Face ID, Touch ID, or device biometrics.')
      setTimeout(() => setSuccessMsg(null), 5000)
    } catch (err) {
      setErrorMsg(err)
    } finally {
      setRegisteringPasskey(false)
    }
  }

  const handleRenamePasskey = async (passkeyId: string) => {
    const trimmed = editingPasskeyName.trim()
    if (!trimmed) return
    setPasskeyActionId(passkeyId)
    setErrorMsg(null)
    try {
      const { error } = await supabase.auth.passkey.update({
        passkeyId,
        friendlyName: trimmed,
      })
      if (error) throw error
      setEditingPasskeyId(null)
      setEditingPasskeyName('')
      await loadPasskeys()
      setSuccessMsg('Passkey label updated.')
      setTimeout(() => setSuccessMsg(null), 3500)
    } catch (err) {
      setErrorMsg(err)
    } finally {
      setPasskeyActionId(null)
    }
  }

  const handleDeletePasskey = async (passkeyId: string) => {
    setConfirmDeletePasskeyId(null)
    setPasskeyActionId(passkeyId)
    setErrorMsg(null)
    try {
      const { error } = await supabase.auth.passkey.delete({ passkeyId })
      if (error) throw error
      await loadPasskeys()
      setSuccessMsg('Passkey removed from your account.')
      setTimeout(() => setSuccessMsg(null), 4000)
    } catch (err) {
      setErrorMsg(err)
    } finally {
      setPasskeyActionId(null)
    }
  }

  const handleSignOutEverywhere = async () => {
    setSigningOutAll(true)
    setErrorMsg(null)
    try {
      const { error } = await supabase.auth.signOut({ scope: 'global' })
      if (error) throw error
      router.push('/login')
      router.refresh()
    } catch (err) {
      setErrorMsg(err)
      setSigningOutAll(false)
    }
  }

  return (
    <div className="space-y-8 max-w-3xl transition-colors">
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
          Security &amp; Authentication Assurance
        </h1>
        <p className="text-xs sm:text-sm text-slate-muted mt-1 leading-relaxed">
          Manage biometric passkeys, two-factor authenticator (AAL2) protection, and active
          sessions.
        </p>
      </div>

      {Boolean(errorMsg) && (
        <MaterialErrorBanner
          error={errorMsg}
          onDismiss={() => setErrorMsg(null)}
          fallbackMessage="A security configuration error occurred."
        />
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-2xl bg-spruce-light border border-spruce/30 text-spruce text-xs font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-3 border border-parchment bg-surface-paper shadow-xs">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-spruce-light text-spruce shrink-0 mt-0.5">
            <Lock className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-serif font-bold text-ink">
              Database-Enforced AAL2 Assurance
            </h2>
            <p className="text-xs text-slate-muted leading-relaxed">
              When Two-Factor Authentication is active on your account, our PostgreSQL database
              strictly enforces cryptographic AAL2 verification for owner-side address disclosure
              approvals, address modifications, and account deletion.
            </p>
          </div>
        </div>
      </div>

      {/* Passkeys & Biometrics Card */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 border border-parchment bg-surface-paper shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-serif font-bold text-ink flex items-center gap-2">
              <Fingerprint className="w-5 h-5 text-caramel stroke-[2.2]" aria-hidden="true" />
              <span>Passkeys &amp; Device Biometrics</span>
            </h2>
            <p className="text-xs text-slate-muted mt-1 leading-relaxed">
              Sign in faster with Face ID, Touch ID, Windows Hello, or hardware security keys.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="passkey-label-input" className="sr-only">
            Passkey device label
          </label>
          <input
            id="passkey-label-input"
            type="text"
            maxLength={40}
            value={passkeyNameInput}
            onChange={(e) => setPasskeyNameInput(e.target.value)}
            placeholder="Device label (e.g., MacBook Pro Touch ID)…"
            disabled={!passkeySupported || registeringPasskey}
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-parchment bg-cotton/50 text-xs text-ink placeholder:text-slate-muted/60 focus:outline-none focus:border-caramel"
          />
          <button
            type="button"
            onClick={handleRegisterPasskey}
            disabled={!passkeySupported || registeringPasskey}
            className="posh-button-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shadow-xs transition-colors min-h-[40px] shrink-0 disabled:opacity-50"
          >
            {registeringPasskey ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Waiting for Passkey…</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Register New Passkey</span>
              </>
            )}
          </button>
        </div>

        {!passkeySupported && (
          <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
            This browser or context does not expose WebAuthn passkeys (`PublicKeyCredential`). Try HTTPS or a modern browser.
          </p>
        )}

        {loadingPasskeys ? (
          <p className="text-xs text-slate-muted">Loading registered passkeys…</p>
        ) : passkeys.length === 0 ? (
          <div className="p-4 rounded-2xl bg-parchment-light/60 border border-dashed border-parchment text-xs text-slate-muted">
            No passkeys registered yet. Register your current device above to enable one-tap biometric sign-in.
          </div>
        ) : (
          <div className="space-y-2.5">
            {passkeys.map((pk) => {
              const isEditing = editingPasskeyId === pk.id
              const isConfirmingDelete = confirmDeletePasskeyId === pk.id
              const busy = passkeyActionId === pk.id

              return (
                <div
                  key={pk.id}
                  className="p-3.5 rounded-2xl border border-parchment bg-parchment-light/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editingPasskeyName}
                          onChange={(e) => setEditingPasskeyName(e.target.value)}
                          maxLength={40}
                          aria-label="Edit passkey label"
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-caramel bg-surface-paper text-xs text-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenamePasskey(pk.id)}
                          disabled={busy || !editingPasskeyName.trim()}
                          className="p-1.5 rounded-lg bg-spruce text-cotton hover:opacity-90 cursor-pointer disabled:opacity-40"
                          title="Save label"
                          aria-label="Save passkey label"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPasskeyId(null)
                            setEditingPasskeyName('')
                          }}
                          className="p-1.5 rounded-lg bg-surface-paper border border-parchment text-slate-muted hover:text-ink cursor-pointer"
                          title="Cancel rename"
                          aria-label="Cancel passkey rename"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-ink truncate">
                          {pk.friendly_name || 'Registered Passkey'}
                        </p>
                        <p className="text-[11px] text-slate-muted font-mono">
                          Added {new Date(pk.created_at).toLocaleDateString()}
                          {pk.last_used_at ? ` · Last used ${new Date(pk.last_used_at).toLocaleDateString()}` : ''}
                        </p>
                      </>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-2 shrink-0">
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5 bg-ribbon-light p-1 rounded-xl border border-ribbon/35">
                          <span className="text-[11px] text-ribbon font-semibold px-1.5">Remove?</span>
                          <button
                            type="button"
                            onClick={() => handleDeletePasskey(pk.id)}
                            disabled={busy}
                            className="px-2.5 py-1 rounded-lg bg-[#FF7D2D] text-[#142530] text-[11px] font-bold hover:bg-[#FF8F4A] cursor-pointer"
                          >
                            {busy ? '…' : 'Yes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePasskeyId(null)}
                            className="px-2 py-1 rounded-lg bg-surface-paper text-ink text-[11px] font-semibold border border-parchment cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPasskeyId(pk.id)
                              setEditingPasskeyName(pk.friendly_name || '')
                            }}
                            disabled={busy}
                            className="p-1.5 rounded-lg border border-parchment bg-surface-paper text-slate-muted hover:text-ink transition-colors cursor-pointer"
                            title="Rename passkey"
                            aria-label="Rename passkey"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePasskeyId(pk.id)}
                            disabled={busy}
                            className="p-1.5 rounded-lg border border-parchment bg-surface-paper text-slate-muted hover:text-ribbon transition-colors cursor-pointer"
                            title="Remove passkey"
                            aria-label="Remove passkey"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* TOTP Authenticator Card */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 border border-parchment bg-surface-paper shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-serif font-bold text-ink flex items-center gap-2">
              <QrCode className="w-5 h-5 text-caramel stroke-[2.2]" aria-hidden="true" />
              <span>Two-Factor Authentication (TOTP Authenticator)</span>
            </h2>
            <p className="text-xs text-slate-muted mt-1 leading-relaxed">
              Compatible with industry-standard apps: Google Authenticator, Bitwarden, 1Password,
              Authy, Aegis, or Apple Keychain.
            </p>
          </div>

          {!hasTotp && !showTotpSetup && (
            <button
              onClick={() => setShowTotpSetup(true)}
              type="button"
              className="posh-button-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shadow-xs transition-colors min-h-[40px] shrink-0"
            >
              <Smartphone className="w-4 h-4" aria-hidden="true" />
              <span>Setup 2FA</span>
            </button>
          )}

          {hasTotp && !showTotpSetup && (
            <button
              onClick={() => setShowTotpSetup(true)}
              type="button"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-parchment bg-surface-paper hover:bg-parchment-light text-ink cursor-pointer transition-colors min-h-[40px] shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-spruce" aria-hidden="true" />
              <span>Manage / Disable 2FA</span>
            </button>
          )}
        </div>

        {hasTotp && !showTotpSetup && (
          <div className="flex items-center gap-2 text-xs font-semibold text-spruce bg-spruce-light p-3.5 rounded-2xl border border-spruce/30">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Two-Factor Authentication is active and protecting your delivery destinations.
            </span>
          </div>
        )}

        {showTotpSetup && (
          <div className="pt-2 border-t border-parchment">
            <TotpSetup
              onComplete={() => {
                setShowTotpSetup(false)
                refreshSecurityFactors()
                setSuccessMsg('Two-Factor Authentication activated successfully!')
              }}
              onDisable={() => {
                setShowTotpSetup(false)
                refreshSecurityFactors()
                setSuccessMsg('Two-Factor Authentication has been disabled.')
              }}
              onCancel={() => setShowTotpSetup(false)}
            />
          </div>
        )}
      </div>

      {/* Session Management */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 border border-parchment bg-surface-paper flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <h2 className="text-base font-serif font-bold text-ink">Active Sessions</h2>
          <p className="text-xs text-slate-muted leading-relaxed">
            Revoke all refresh tokens across every browser and device signed into your Wishlink
            account.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOutEverywhere}
          disabled={signingOutAll}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-ribbon/40 bg-ribbon-light text-ribbon hover:bg-ribbon-light/80 cursor-pointer min-h-[42px] shrink-0"
        >
          {signingOutAll ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{signingOutAll ? 'Signing Out…' : 'Sign Out Everywhere'}</span>
        </button>
      </div>
    </div>
  )
}
