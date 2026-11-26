'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Pencil, Check, X, Loader2 } from 'lucide-react'
import ShareProfileButton from '@/components/ShareProfileButton'
import SurpriseModeToggle from '@/components/SurpriseModeToggle'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'

interface RegistryProfileBarProps {
  userId: string
  username: string | null
  initialDisplayName: string | null
  initialSurpriseMode: boolean
  totalCount: number
  reservedCount: number
}

export default function RegistryProfileBar({
  userId,
  username,
  initialDisplayName,
  initialSurpriseMode,
  totalCount,
  reservedCount,
}: RegistryProfileBarProps) {
  const supabase = createClient()
  const router = useRouter()

  const [displayName, setDisplayName] = useState(initialDisplayName || username || 'My Wishlist')
  const [editing, setEditing] = useState(false)
  const [draftName, setDraftName] = useState(displayName)
  const [saving, setSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  const [error, setError] = useState<unknown | null>(null)

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = draftName.trim().slice(0, 80)
    if (!clean) {
      setError('Registry display name cannot be empty.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ pet_name: clean })
        .eq('id', userId)

      if (updateErr) throw updateErr

      setDisplayName(clean)
      setEditing(false)
      setSavedNotice(true)
      setTimeout(() => setSavedNotice(false), 2500)
      router.refresh()
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          {editing ? (
            <form onSubmit={handleSaveName} className="flex items-center gap-2 flex-wrap">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                maxLength={80}
                autoFocus
                aria-label="Public registry title"
                className="px-3.5 py-1.5 rounded-xl border border-parchment bg-surface-paper text-ink font-serif font-bold text-lg sm:text-xl focus:outline-none focus:border-caramel min-h-[40px]"
              />
              <button
                type="submit"
                disabled={saving || !draftName.trim()}
                className="posh-button-primary inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer min-h-[38px]"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>Save</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftName(displayName)
                  setEditing(false)
                  setError(null)
                }}
                className="p-2 rounded-xl border border-parchment bg-surface-paper text-slate-muted hover:text-ink cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center"
                aria-label="Cancel editing title"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
                {displayName}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setDraftName(displayName)
                  setEditing(true)
                }}
                title="Rename public registry title"
                aria-label="Rename public registry title"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-parchment-light text-slate-muted hover:text-ink border border-parchment transition-colors cursor-pointer"
              >
                <Pencil className="w-3 h-3 text-caramel" />
                <span>Rename</span>
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-spruce-light text-spruce border border-spruce/30">
                  <Check className="w-3 h-3" />
                  Saved
                </span>
              )}
            </div>
          )}

          <p className="text-xs sm:text-sm text-slate-muted">
            {totalCount} {totalCount === 1 ? 'curated wish' : 'curated wishes'}
            {username ? ` · wishlink.me/${username}` : ''}
            {initialSurpriseMode ? (
              <span className="text-spruce font-medium"> · Spoiler-Free Mode active</span>
            ) : (
              reservedCount > 0 && ` · ${reservedCount} reserved or gifted`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SurpriseModeToggle userId={userId} initialSurpriseMode={initialSurpriseMode} />
          {username && <ShareProfileButton username={username} petName={displayName} />}
        </div>
      </div>

      {Boolean(error) && (
        <MaterialErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          fallbackMessage="Unable to update your registry title."
        />
      )}
    </div>
  )
}
