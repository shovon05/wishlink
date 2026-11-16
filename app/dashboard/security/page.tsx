'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import TotpSetup from '@/components/TotpSetup'
import {
  ShieldCheck,
  QrCode,
  CheckCircle2,
  Lock,
  Smartphone,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'

export default function SecurityPage() {
  const supabase = createClient()

  const [hasTotp, setHasTotp] = useState(false)
  const [showTotpSetup, setShowTotpSetup] = useState(false)
  const [errorMsg, setErrorMsg] = useState<unknown | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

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

  useEffect(() => {
    let active = true
    const loadFactors = async () => {
      try {
        const { data, error } = await supabase.auth.mfa.listFactors()
        if (error) throw error

        if (active && data?.totp) {
          setHasTotp(data.totp.some((f) => f.status === 'verified'))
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

  return (
    <div className="space-y-8 max-w-3xl transition-colors">
      {/* Title */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink dark:text-[#F4F0E5] tracking-tight">
          Security & Authentication Assurance
        </h1>
        <p className="text-xs sm:text-sm text-slate-muted dark:text-[#B8C9B9] mt-1 leading-relaxed">
          Manage your two-factor authenticator app (AAL2) to protect sensitive delivery address disclosures.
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
        <div className="p-4 rounded-2xl bg-spruce-light dark:bg-[#14261E] border border-spruce/30 text-spruce dark:text-[#8BBB93] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* AAL2 Architectural Guarantee Callout */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-3 border border-parchment dark:border-[#253D31] bg-white dark:bg-[#14251D] shadow-xs">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-spruce-light dark:bg-[#14261E] text-spruce dark:text-[#8BBB93] shrink-0 mt-0.5">
            <Lock className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-serif font-bold text-ink dark:text-[#F4F0E5]">
              Database-Enforced AAL2 Assurance
            </h3>
            <p className="text-xs text-slate-muted dark:text-[#B8C9B9] leading-relaxed">
              When Two-Factor Authentication is active on your account, our PostgreSQL database strictly enforces
              cryptographic AAL2 verification for owner-side address disclosure approvals and address modifications.
              An attacker with your password alone cannot expose or alter your saved delivery destinations.
            </p>
          </div>
        </div>
      </div>

      {/* TOTP Two-Factor Authentication */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 border border-parchment dark:border-[#253D31] bg-white dark:bg-[#14251D] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-serif font-bold text-ink dark:text-[#F4F0E5] flex items-center gap-2">
              <QrCode className="w-5 h-5 text-caramel stroke-[2.2]" />
              <span>Two-Factor Authentication (TOTP Authenticator)</span>
            </h2>
            <p className="text-xs text-slate-muted dark:text-[#B8C9B9] mt-1 leading-relaxed">
              Compatible with industry-standard apps: Google Authenticator, Bitwarden, 1Password, Authy, Aegis, or Apple Keychain.
            </p>
          </div>

          {!hasTotp && !showTotpSetup && (
            <button
              onClick={() => setShowTotpSetup(true)}
              type="button"
              className="posh-button-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shadow-xs active:scale-98 transition-all min-h-[40px] shrink-0"
            >
              <Smartphone className="w-4 h-4" />
              <span>Setup 2FA</span>
            </button>
          )}
        </div>

        {hasTotp && (
          <div className="flex items-center gap-2 text-xs font-semibold text-spruce dark:text-[#8BBB93] bg-spruce-light dark:bg-[#14261E] p-3.5 rounded-2xl border border-spruce/30">
            <ShieldCheck className="w-4 h-4" />
            <span>Two-Factor Authentication is active and protecting your delivery destinations.</span>
          </div>
        )}

        {showTotpSetup && (
          <div className="pt-2 border-t border-parchment dark:border-[#253D31]">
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
