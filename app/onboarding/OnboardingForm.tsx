'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Check, X, Loader2, ArrowRight } from 'lucide-react'
import { validateHandleCandidate } from '@/lib/username-utils'

export default function OnboardingForm({ userId, petName }: { userId: string, petName: string | null }) {
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const suggestions = useMemo(() => {
    if (!petName) return []
    const base = petName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()
    if (base.length < 3) return []
    return [
      base,
      `${base}42`,
      `${base}_7`
    ]
  }, [petName])

  useEffect(() => {
    let active = true

    const checkAvailability = async () => {
      if (!username) {
        if (active) {
          setIsAvailable(null)
          setError('')
        }
        return
      }

      const validation = validateHandleCandidate(username)
      if (!validation.valid) {
        if (active) {
          setError(validation.error || 'Invalid handle.')
          setIsAvailable(null)
        }
        return
      }

      if (active) {
        setError('')
        setIsChecking(true)
      }

      const { data: available, error: rpcError } = await supabase.rpc(
        'check_username_availability',
        { p_username: validation.normalized }
      )

      if (!active) return

      if (rpcError) {
        // Fallback if migration 009 (check_username_availability RPC) has not been applied yet
        if (rpcError.code === 'PGRST202') {
          const { data: existing, error: queryError } = await supabase
            .from('profiles')
            .select('id')
            .eq('username', validation.normalized)
            .maybeSingle()

          if (!active) return

          if (queryError) {
            setError('Unable to check handle availability right now. Please try again.')
            setIsAvailable(null)
          } else {
            setIsAvailable(!existing)
          }
        } else {
          setError('Unable to check handle availability right now. Please try again.')
          setIsAvailable(null)
        }
      } else {
        setIsAvailable(Boolean(available))
      }
      setIsChecking(false)
    }

    const timeoutId = setTimeout(() => {
      checkAvailability()
    }, 400)

    return () => {
      active = false
      clearTimeout(timeoutId)
    }
  }, [username, userId, supabase])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAvailable || error || isSubmitting) return

    const validation = validateHandleCandidate(username)
    if (!validation.valid) {
      setError(validation.error || 'Invalid handle.')
      return
    }

    setIsSubmitting(true)
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ username: validation.normalized, onboarding_completed: true })
      .eq('id', userId)

    if (updateError) {
      if (updateError.code === '23505') {
        setError('This handle was just claimed by someone else. Please try another.')
        setIsAvailable(false)
      } else {
        setError('An unexpected error occurred. Please try again.')
      }
      setIsSubmitting(false)
    } else {
      router.push('/dashboard/addresses')
      router.refresh()
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label htmlFor="username" className="block text-xs font-serif font-bold text-ink mb-1.5">
          Your Wishlink URL
        </label>
        <div className="relative flex items-center rounded-2xl border border-parchment bg-surface-paper overflow-hidden shadow-2xs focus-within:border-caramel focus-within:ring-1 focus-within:ring-caramel transition-colors">
          <span className="pl-3.5 pr-1 text-xs font-semibold text-slate-muted select-none">
            wishlink.me/
          </span>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-zA-Z0-9_]/g, ''))}
            placeholder="yourname…"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="flex-1 px-1 py-3 text-sm text-ink placeholder:text-slate-muted/50 focus:outline-none bg-transparent"
          />

          <div className="pr-3.5 flex items-center">
            {isChecking && <Loader2 className="w-4 h-4 animate-spin text-caramel" aria-hidden="true" />}
            {!isChecking && isAvailable === true && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-spruce bg-spruce-light px-2.5 py-0.5 rounded-full border border-spruce/30">
                <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                Available
              </span>
            )}
            {!isChecking && isAvailable === false && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ribbon bg-ribbon-light px-2.5 py-0.5 rounded-full border border-ribbon/30">
                <X className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                Taken
              </span>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-1.5 text-xs text-ribbon font-medium">
            {error}
          </p>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold text-slate-muted block">
            Suggested handles:
          </span>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setUsername(suggestion)}
                className="px-3 py-1 text-xs font-semibold bg-parchment-light border border-parchment hover:border-caramel text-ink rounded-full transition-colors cursor-pointer shadow-2xs"
              >
                @{suggestion}
              </button>
            ))}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={!isAvailable || !!error || isSubmitting}
        className="posh-button-primary w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl text-sm font-semibold transition-colors shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Claiming Handle…</span>
          </>
        ) : (
          <>
            <span>Claim My Wishlink</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  )
}
