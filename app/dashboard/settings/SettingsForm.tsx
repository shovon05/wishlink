'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { OwnerProfileDTO } from '@/lib/dal/auth'
import { validateHandleCandidate } from '@/lib/username-utils'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import {
  CheckCircle2,
  Download,
  Globe,
  Loader2,
  Save,
  Trash2,
  AlertTriangle,
  Eye,
} from 'lucide-react'

export default function SettingsForm({
  initialProfile,
  userEmail,
}: {
  initialProfile: OwnerProfileDTO
  userEmail: string | null
}) {
  const supabase = createClient()
  const router = useRouter()

  const [username, setUsername] = useState(initialProfile.username)
  const [petName, setPetName] = useState(initialProfile.pet_name || '')
  const [bio, setBio] = useState(initialProfile.bio || '')
  const [preferredLocale, setPreferredLocale] = useState<'en' | 'bn'>(
    initialProfile.preferred_locale
  )
  const [visibility, setVisibility] = useState<'public' | 'signed_in' | 'private'>(
    initialProfile.visibility
  )
  const [allowIndexing, setAllowIndexing] = useState(initialProfile.allow_indexing)
  const [acceptingGifts, setAcceptingGifts] = useState(initialProfile.accepting_gifts)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown | null>(null)
  const [successMsg, setSuccessMsg] = useState('')

  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<unknown | null>(null)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg('')

    const handleCheck = validateHandleCandidate(username)
    if (!handleCheck.valid) {
      setError(handleCheck.error || 'Invalid handle.')
      return
    }

    setSaving(true)
    try {
      if (handleCheck.normalized !== initialProfile.username.toLowerCase()) {
        const { data: available, error: availErr } = await supabase.rpc(
          'check_username_availability',
          { p_username: handleCheck.normalized }
        )
        if (availErr) throw availErr
        if (!available) {
          setError('That username is already taken or reserved. Please choose another.')
          setSaving(false)
          return
        }
      }

      const effectiveIndexing = visibility === 'public' ? allowIndexing : false

      const { error: updateErr } = await supabase
        .from('profiles')
        .update({
          username: handleCheck.normalized,
          pet_name: petName.trim().slice(0, 80) || handleCheck.normalized,
          bio: bio.trim().slice(0, 300) || null,
          preferred_locale: preferredLocale,
          visibility,
          allow_indexing: effectiveIndexing,
          accepting_gifts: acceptingGifts,
        })
        .eq('id', initialProfile.id)

      if (updateErr) throw updateErr

      if (!effectiveIndexing && allowIndexing) {
        setAllowIndexing(false)
      }

      setSuccessMsg('Profile and privacy settings saved.')
      setTimeout(() => setSuccessMsg(''), 3500)
      router.refresh()
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deleting) return
    setDeleteError(null)
    setDeleting(true)
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: 'DELETE' }),
      })
      const payload = (await res.json().catch(() => ({}))) as { error?: string; code?: string }
      if (!res.ok) {
        const err = new Error(payload.error || 'Unable to delete account.')
        if (payload.code) Object.assign(err, { code: payload.code })
        throw err
      }
      router.push('/?home=1')
      router.refresh()
    } catch (err) {
      setDeleteError(err)
      setDeleting(false)
    }
  }

  const isDeleteMfaError =
    Boolean(deleteError) &&
    typeof deleteError === 'object' &&
    deleteError !== null &&
    String((deleteError as { code?: unknown }).code || '') === '42501'

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 border border-parchment bg-surface-paper md-elevation-1"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-serif font-bold text-ink">Public Profile &amp; Visibility</h2>
            <p className="text-xs text-slate-muted">
              {userEmail ? `Signed in as ${userEmail}` : 'Manage your registry identity and visibility.'}
            </p>
          </div>
          <Eye className="w-4 h-4 text-caramel" aria-hidden="true" />
        </div>

        {Boolean(error) && (
          <MaterialErrorBanner
            error={error}
            onDismiss={() => setError(null)}
            fallbackMessage="Failed to update profile settings."
          />
        )}

        {successMsg && (
          <div
            role="status"
            aria-live="polite"
            className="p-3.5 rounded-2xl bg-spruce-light border border-spruce/35 text-xs font-semibold text-spruce flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-display-name" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Display Name
            </label>
            <input
              id="settings-display-name"
              type="text"
              maxLength={80}
              value={petName}
              onChange={(e) => setPetName(e.target.value)}
              placeholder="Your name or registry title…"
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
            />
          </div>

          <div>
            <label htmlFor="settings-username" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Wishlink Handle (@username)
            </label>
            <input
              id="settings-username"
              type="text"
              maxLength={30}
              spellCheck={false}
              autoCapitalize="none"
              value={username}
              onChange={(e) =>
                setUsername(e.target.value.toLowerCase().replace(/[^a-zA-Z0-9_]/g, ''))
              }
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm font-mono bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="settings-bio" className="text-[11px] font-semibold text-slate-muted block mb-1">
            Short Registry Bio (Optional, public when profile is visible)
          </label>
          <textarea
            id="settings-bio"
            rows={2}
            maxLength={300}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="e.g. Birthday wishes & home essentials — thank you for celebrating with me!…"
            className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-visibility" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Who can view your wishlist
            </label>
            <select
              id="settings-visibility"
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as 'public' | 'signed_in' | 'private')
              }
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
            >
              <option value="public">Public (Anyone with the link)</option>
              <option value="signed_in">Signed-in visitors only</option>
              <option value="private">Private (Only me)</option>
            </select>
          </div>

          <div>
            <label htmlFor="settings-locale" className="text-[11px] font-semibold text-slate-muted flex items-center gap-1 mb-1">
              <Globe className="w-3 h-3 text-caramel" aria-hidden="true" />
              <span>Preferred Language</span>
            </label>
            <select
              id="settings-locale"
              value={preferredLocale}
              onChange={(e) => setPreferredLocale(e.target.value as 'en' | 'bn')}
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
            >
              <option value="en">English (en)</option>
              <option value="bn">বাংলা / Bangla (bn)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-parchment bg-parchment-light/40 cursor-pointer">
            <input
              type="checkbox"
              checked={acceptingGifts}
              onChange={(e) => setAcceptingGifts(e.target.checked)}
              className="mt-0.5 accent-[#233C4B]"
            />
            <div>
              <span className="text-xs font-semibold text-ink block">
                Accept new gift reservations
              </span>
              <span className="text-[11px] text-slate-muted">
                Uncheck to temporarily pause incoming gift requests while keeping your list visible.
              </span>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 p-3.5 rounded-2xl border border-parchment bg-parchment-light/40 ${
              visibility !== 'public' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <input
              type="checkbox"
              checked={visibility === 'public' ? allowIndexing : false}
              disabled={visibility !== 'public'}
              onChange={(e) => setAllowIndexing(e.target.checked)}
              className="mt-0.5 accent-[#233C4B]"
            />
            <div>
              <span className="text-xs font-semibold text-ink block">
                Allow search engines to index my public profile
              </span>
              <span className="text-[11px] text-slate-muted">
                Off by default (`noindex`). Disabled automatically when visibility is private or
                signed-in only.
              </span>
            </div>
          </label>
        </div>

        <div className="flex justify-end pt-2 border-t border-parchment">
          <button
            type="submit"
            disabled={saving}
            className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[42px]"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{saving ? 'Saving…' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Data Export */}
      <div className="paper-tag rounded-3xl p-6 sm:p-7 border border-parchment bg-surface-paper flex flex-col sm:flex-row sm:items-center justify-between gap-4 md-elevation-1">
        <div className="space-y-1">
          <h2 className="text-base font-serif font-bold text-ink">Export Your Data (JSON)</h2>
          <p className="text-xs text-slate-muted leading-relaxed">
            Download a portable copy of your profile, wishlist items, saved addresses, and gift
            request history.
          </p>
        </div>
        <a
          href="/api/account/export"
          download="wishlink-account-export.json"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-surface-paper border border-parchment hover:border-caramel text-ink shrink-0 min-h-[42px]"
        >
          <Download className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
          <span>Download JSON</span>
        </a>
      </div>

      {/* Permanent Account Deletion */}
      <form
        onSubmit={handleDeleteAccount}
        className="paper-tag rounded-3xl p-6 sm:p-7 space-y-4 border border-ribbon/40 bg-ribbon-light/30 md-elevation-1"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-ribbon shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-base font-serif font-bold text-ink">Delete Account &amp; Data</h2>
            <p className="text-xs text-slate-muted leading-relaxed">
              Permanently deletes your account, profile, wishlist items, saved delivery addresses,
              and notifications. This action cannot be undone.
            </p>
          </div>
        </div>

        {Boolean(deleteError) && (
          <div className="space-y-2">
            <MaterialErrorBanner
              error={deleteError}
              onDismiss={() => setDeleteError(null)}
              fallbackMessage="Unable to delete account."
            />
            {isDeleteMfaError && (
              <div className="px-4 py-2.5 rounded-xl bg-[#FFF8DF] dark:bg-[#2B2718] border border-[#FAC846]/60 text-xs flex items-center justify-between gap-3">
                <span className="text-ink font-medium">
                  Verify your 2FA code (AAL2) before deleting your account.
                </span>
                <Link
                  href="/mfa-challenge?next=/dashboard/settings"
                  className="font-bold text-ribbon underline shrink-0"
                >
                  Verify 2FA session
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="delete-confirm-input" className="text-[11px] font-semibold text-ink block mb-1">
              Type <code>DELETE</code> to confirm
            </label>
            <input
              id="delete-confirm-input"
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              spellCheck={false}
              autoComplete="off"
              className="w-full px-3.5 py-2.5 border border-ribbon/40 rounded-xl text-xs font-mono bg-surface-paper text-ink focus:outline-none focus:border-ribbon min-h-[42px]"
            />
          </div>

          <button
            type="submit"
            disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deleting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#FF7D2D] text-[#142530] hover:bg-[#FF8F4A] disabled:opacity-45 cursor-pointer min-h-[42px] shrink-0"
          >
            {deleting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{deleting ? 'Deleting…' : 'Permanently Delete Account'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
