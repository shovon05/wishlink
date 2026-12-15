'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Shield, Heart, ArrowRight, Copy, Check, Mail } from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { SESSION_RESERVATIONS_KEY } from '@/components/MyGiftReservations'

interface Props {
  itemId: string
  itemTitle: string
  username: string
  petName?: string
}

export default function GiftReservationForm({ itemId, itemTitle, username, petName }: Props) {
  const recipientName = petName || username

  const [isAnonymous, setIsAnonymous] = useState(true)
  const [contactInfo, setContactInfo] = useState('')
  const [gifterEmail, setGifterEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<unknown | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  const [successData, setSuccessData] = useState<{
    reservation_id: string
    access_token: string
  } | null>(null)

  const handleReserve = async (e?: React.FormEvent) => {
    if (e?.preventDefault) {
      e.preventDefault()
    }

    const sanitizedContact = contactInfo.trim()
    const sanitizedEmail = gifterEmail.trim().toLowerCase()

    if (!isAnonymous && !sanitizedContact) {
      setError('Please provide your name or a short note.')
      return
    }
    if (!isAnonymous && sanitizedContact.length > 200) {
      setError('Note is too long (maximum 200 characters).')
      return
    }
    if (sanitizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sanitizedEmail)) {
      setError('Please enter a valid email address for status updates.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wishlist_item_id: itemId,
          is_anonymous: isAnonymous,
          gifter_contact: isAnonymous ? null : sanitizedContact,
          gifter_email: sanitizedEmail || null,
        }),
      })

      const payload = (await response.json().catch(() => ({}))) as {
        reservation_id?: string
        access_token?: string
        error?: string
        code?: string
      }

      if (!response.ok) {
        if (payload.error?.includes('no longer available')) {
          setError('Someone just reserved this gift moments ago.')
          return
        }
        const err = new Error(payload.error || 'Unable to reserve this gift at this time.')
        if (payload.code) Object.assign(err, { code: payload.code })
        setError(err)
        return
      }

      if (!payload.reservation_id || !payload.access_token) {
        throw new Error('Failed to retrieve reservation details.')
      }

      // Store bearer token in sessionStorage only (auto-cleared when tab/browser closes) and purge legacy localStorage
      try {
        localStorage.removeItem('gift_reservations')
        const existingStr = sessionStorage.getItem(SESSION_RESERVATIONS_KEY)
        const existingArr = existingStr ? JSON.parse(existingStr) : []
        const filtered = Array.isArray(existingArr)
          ? existingArr.filter((r) => r?.reservation_id !== payload.reservation_id)
          : []
        filtered.push({
          reservation_id: payload.reservation_id,
          access_token: payload.access_token,
          item_title: itemTitle || 'Untitled Gift',
          reserved_at: new Date().toISOString(),
        })
        sessionStorage.setItem(SESSION_RESERVATIONS_KEY, JSON.stringify(filtered))
        window.dispatchEvent(new Event('wishlink:reservations-updated'))
      } catch {
        // Storage may be disabled in private browsing; non-blocking
      }

      setSuccessData({
        reservation_id: payload.reservation_id,
        access_token: payload.access_token,
      })
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  const handleCopySecretLink = async () => {
    if (!successData) return
    const trackerUrl = `${window.location.origin}/reservations/${successData.reservation_id}#token=${successData.access_token}`
    try {
      await navigator.clipboard.writeText(trackerUrl)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      // Clipboard fallback
    }
  }

  if (successData) {
    const reservationUrl = `/reservations/${successData.reservation_id}#token=${successData.access_token}`

    return (
      <div className="text-center py-4 space-y-6">
        <div className="w-14 h-14 bg-spruce-light text-spruce rounded-2xl flex items-center justify-center mx-auto border border-spruce/30 md-elevation-1">
          <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h3 className="text-2xl font-serif font-bold text-ink">Gift Reserved!</h3>
          <p className="text-sm text-slate-muted max-w-sm mx-auto leading-relaxed">
            We notified {recipientName}. This reservation holds the item for 7 days while they
            review your request and choose delivery details.
          </p>
        </div>

        <div className="paper-tag rounded-2xl p-4 sm:p-5 border border-parchment bg-parchment-light/60 space-y-3.5 text-left md-elevation-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-muted">
              Private Tracking Link
            </span>
            <button
              onClick={handleCopySecretLink}
              type="button"
              className="text-xs font-semibold text-caramel hover:text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer py-1"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-spruce" aria-hidden="true" />
                  <span className="text-spruce">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-slate-muted leading-relaxed">
            Bookmark or copy this private link now. For security, your ticket secret is only stored
            for this browser session and is never sent by email.
          </p>

          <Link
            href={reservationUrl}
            className="posh-button-primary w-full py-3 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
          >
            <span>Open Delivery Tracker Ticket</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div>
          <Link
            href={`/${username}`}
            className="text-xs text-slate-muted hover:text-ink font-semibold transition-colors py-2 inline-block min-h-[36px]"
          >
            Return to registry
          </Link>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleReserve} className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-serif font-bold text-ink">Reserve This Gift</h2>
        <p className="text-xs text-slate-muted">
          Reserving signals your intent to gift and holds this item for 7 days pending recipient approval.
        </p>
      </div>

      <div className="space-y-3" role="radiogroup" aria-label="Gifter privacy preference">
        <label
          className={`flex items-start gap-3.5 p-4 rounded-2xl border transition-colors cursor-pointer min-h-[48px] focus-within:ring-2 focus-within:ring-caramel ${
            isAnonymous
              ? 'border-[#5F9B8C] bg-caramel-light/60 md-elevation-1'
              : 'border-parchment bg-surface-paper hover:bg-parchment-light/60 text-slate-muted'
          }`}
        >
          <input
            type="radio"
            name="reservation-privacy"
            value="anonymous"
            checked={isAnonymous}
            onChange={() => setIsAnonymous(true)}
            className="sr-only"
          />
          <div className="pt-0.5">
            <div
              aria-hidden="true"
              className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                isAnonymous ? 'border-caramel bg-caramel' : 'border-slate-muted/50 bg-surface-paper'
              }`}
            >
              {isAnonymous && <div className="w-1.5 h-1.5 rounded-full bg-surface-paper" />}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-sm font-semibold text-ink flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
              Gift anonymously (Default)
            </span>
            <span className="block text-xs text-slate-muted leading-relaxed">
              {recipientName} will know someone reserved this item, but your identity stays private.
            </span>
          </div>
        </label>

        <label
          className={`flex items-start gap-3.5 p-4 rounded-2xl border transition-colors cursor-pointer min-h-[48px] focus-within:ring-2 focus-within:ring-ribbon ${
            !isAnonymous
              ? 'border-[#FF7D2D] bg-ribbon-light/60 md-elevation-1'
              : 'border-parchment bg-surface-paper hover:bg-parchment-light/60 text-slate-muted'
          }`}
        >
          <input
            type="radio"
            name="reservation-privacy"
            value="identified"
            checked={!isAnonymous}
            onChange={() => setIsAnonymous(false)}
            className="sr-only"
          />
          <div className="pt-0.5">
            <div
              aria-hidden="true"
              className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                !isAnonymous ? 'border-ribbon bg-ribbon' : 'border-slate-muted/50 bg-surface-paper'
              }`}
            >
              {!isAnonymous && <div className="w-1.5 h-1.5 rounded-full bg-surface-paper" />}
            </div>
          </div>
          <div className="space-y-2 flex-1">
            <div>
              <span className="text-sm font-semibold text-ink flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-ribbon" aria-hidden="true" />
                Include my name or note
              </span>
              <span className="block text-xs text-slate-muted mt-0.5 leading-relaxed">
                Let {recipientName} know this gift is from you.
              </span>
            </div>

            {!isAnonymous && (
              <div className="pt-1">
                <label htmlFor="gifter-contact-input" className="sr-only">
                  Your name or friendly note
                </label>
                <input
                  id="gifter-contact-input"
                  type="text"
                  required
                  maxLength={200}
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="Your name or friendly note (e.g. Alex & Sam)…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-parchment text-sm bg-surface-paper text-ink placeholder:text-slate-muted/60 focus:outline-none focus:border-caramel transition-colors min-h-[44px]"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            )}
          </div>
        </label>
      </div>

      {/* Optional private gifter email for approval/status alerts */}
      <div className="space-y-1.5 p-4 rounded-2xl bg-parchment-light/50 border border-parchment">
        <label
          htmlFor="gifter-email-input"
          className="text-xs font-semibold text-ink flex items-center gap-1.5"
        >
          <Mail className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
          <span>Email for approval updates (Optional &amp; Private)</span>
        </label>
        <input
          id="gifter-email-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          maxLength={254}
          value={gifterEmail}
          onChange={(e) => setGifterEmail(e.target.value)}
          placeholder="you@example.com…"
          className="w-full px-3.5 py-2.5 rounded-xl border border-parchment text-xs sm:text-sm bg-surface-paper text-ink placeholder:text-slate-muted/60 focus:outline-none focus:border-caramel min-h-[42px]"
        />
        <p className="text-[11px] text-slate-muted leading-relaxed">
          Used only to notify you when {recipientName} approves or declines your request. Never shown
          to the recipient or on public pages.
        </p>
      </div>

      {Boolean(error) && (
        <MaterialErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          onRetry={() => handleReserve()}
          fallbackMessage="Unable to reserve this gift at this time."
        />
      )}

      <button
        type="submit"
        disabled={loading}
        className="posh-button-rose w-full py-3.5 px-4 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer disabled:opacity-50 min-h-[48px]"
      >
        {loading ? 'Reserving gift…' : 'Confirm gift reservation'}
      </button>
    </form>
  )
}
