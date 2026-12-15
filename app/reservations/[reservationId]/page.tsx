'use client'

import { useEffect, useState, use, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import {
  ShieldCheck,
  MapPin,
  Copy,
  Check,
  Clock,
  RefreshCw,
  Home,
  Lock,
  ShieldOff,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  Send,
  KeyRound,
  Loader2,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import SafeProductImage from '@/components/SafeProductImage'
import { resolveTokenFromUrl } from '@/lib/token-utils.mjs'
import { isValidUuid } from '@/lib/username-utils'
import { getSafeHttpUrl } from '@/lib/url-utils'
import { formatCurrencyAmount } from '@/lib/currency'
import ThemeToggle from '@/components/ThemeToggle'
import { SESSION_RESERVATIONS_KEY } from '@/components/MyGiftReservations'

type Props = {
  params: Promise<{ reservationId: string }>
}

type TicketState =
  | 'approved'
  | 'sent_by_gifter'
  | 'pending_approval'
  | 'revoked'
  | 'expired'
  | 'cancelled'
  | 'completed'
  | 'invalid'

interface TicketItemDetails {
  title: string | null
  image_url: string | null
  price: string | null
  price_amount: number | null
  price_currency: string | null
  product_url: string | null
  recipient_name: string | null
  recipient_username: string | null
}

interface AddressSnapshotData {
  label?: string
  recipient_name?: string | null
  street_line_1?: string | null
  street_line_2?: string | null
  city?: string | null
  region?: string | null
  postal_code?: string | null
  country?: string | null
  phone?: string | null
  delivery_notes?: string | null
  formatted_address?: string | null
}

export default function ReservationTrackerPage({ params }: Props) {
  const { reservationId } = use(params)
  const supabase = createClient()

  const [token, setToken] = useState<string | null>(null)
  const [manualTokenInput, setManualTokenInput] = useState('')
  const [rejectedQueryToken, setRejectedQueryToken] = useState(false)
  const [ticketState, setTicketState] = useState<TicketState>('pending_approval')
  const [address, setAddress] = useState<{
    label: string
    full_address: string
    snapshot?: AddressSnapshotData | null
    expires_at?: string | null
  } | null>(null)
  const [itemDetails, setItemDetails] = useState<TicketItemDetails | null>(null)
  const [sentAt, setSentAt] = useState<string | null>(null)
  const [sentNote, setSentNote] = useState('')
  const [markingSent, setMarkingSent] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown | null>(null)
  const [copiedAddress, setCopiedAddress] = useState(false)

  const queryTicketStatus = useCallback(
    async (tokenValue: string) => {
      if (!isValidUuid(reservationId)) {
        setTicketState('invalid')
        setAddress(null)
        return
      }

      const { data, error: rpcError } = await supabase.rpc('get_reservation_ticket_status', {
        p_reservation_id: reservationId,
        p_access_token: tokenValue,
      })

      if (rpcError) throw rpcError

      const row = Array.isArray(data) ? data[0] : data
      if (!row) {
        setTicketState('invalid')
        setAddress(null)
        setItemDetails(null)
        return
      }

      const state = row.ticket_state as TicketState
      setTicketState(state)
      setSentAt(row.sent_at ?? null)

      setItemDetails({
        title: row.item_title ?? null,
        image_url: row.item_image_url ?? null,
        price: row.item_price ?? null,
        price_amount: row.item_price_amount ?? null,
        price_currency: row.item_price_currency ?? null,
        product_url: row.item_product_url ?? null,
        recipient_name: row.recipient_name ?? null,
        recipient_username: row.recipient_username ?? null,
      })

      if (state === 'approved' && row.full_address) {
        setAddress({
          label: row.address_label || 'Destination Address',
          full_address: row.full_address,
          snapshot: (row.address_snapshot as AddressSnapshotData | null) ?? null,
          expires_at: row.disclosure_expires_at || row.expires_at || null,
        })
      } else {
        setAddress(null)
      }
    },
    [reservationId, supabase]
  )

  const fetchStatus = async (tokenValue: string) => {
    setLoading(true)
    setError(null)
    try {
      await queryTicketStatus(tokenValue)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let ignore = false

    const loadData = async () => {
      if (!isValidUuid(reservationId)) {
        if (!ignore) {
          setTicketState('invalid')
          setAddress(null)
          setLoading(false)
        }
        return
      }

      let resolvedToken: string | null = null
      if (typeof window !== 'undefined') {
        // Strip legacy ?token= query parameter without accepting it (DEC-003)
        if (window.location.search) {
          const searchParams = new URLSearchParams(window.location.search)
          if (searchParams.has('token')) {
            searchParams.delete('token')
            const remainingSearch = searchParams.toString()
            const cleanUrl = `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ''}${window.location.hash}`
            window.history.replaceState(null, '', cleanUrl)
            if (!ignore) setRejectedQueryToken(true)
          }
        }

        resolvedToken = resolveTokenFromUrl(window.location.hash)

        // Fallback: check current tab sessionStorage for this reservationId
        if (!resolvedToken) {
          try {
            const rawSession = sessionStorage.getItem(SESSION_RESERVATIONS_KEY)
            if (rawSession) {
              const parsed = JSON.parse(rawSession) as Array<{
                reservation_id?: string
                access_token?: string
              }>
              const match = Array.isArray(parsed)
                ? parsed.find((r) => r?.reservation_id === reservationId && r?.access_token)
                : null
              if (match?.access_token) {
                resolvedToken = match.access_token
                window.history.replaceState(
                  null,
                  '',
                  `${window.location.pathname}#token=${encodeURIComponent(resolvedToken)}`
                )
              }
            }
          } catch {
            // Ignore sessionStorage read errors
          }
        }
      }

      if (!resolvedToken) {
        if (!ignore) {
          setLoading(false)
        }
        return
      }

      if (!ignore) {
        setToken(resolvedToken)
      }

      try {
        await queryTicketStatus(resolvedToken)
      } catch (err) {
        if (!ignore) {
          setError(err)
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }

    loadData()
    return () => {
      ignore = true
    }
  }, [reservationId, queryTicketStatus])

  const handleManualTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    let candidate = manualTokenInput.trim()
    if (!candidate) return
    if (candidate.includes('#token=')) {
      candidate = resolveTokenFromUrl(candidate.slice(candidate.indexOf('#'))) || candidate
    }
    setToken(candidate)
    if (typeof window !== 'undefined') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}#token=${encodeURIComponent(candidate)}`
      )
    }
    await fetchStatus(candidate)
  }

  const handleCopyAddress = async () => {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address.full_address)
      setCopiedAddress(true)
      setTimeout(() => setCopiedAddress(false), 2000)
    } catch {
      // Clipboard fallback
    }
  }

  const handleMarkGiftSent = async () => {
    if (!token || markingSent) return
    setMarkingSent(true)
    setError(null)
    try {
      const res = await fetch(`/api/reservations/${reservationId}/sent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access_token: token,
          sent_note: sentNote.trim() || null,
        }),
      })
      const payload = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        throw new Error(payload.error || 'Unable to mark gift as sent.')
      }
      await queryTicketStatus(token)
    } catch (err) {
      setError(err)
    } finally {
      setMarkingSent(false)
    }
  }

  const formattedItemPrice =
    itemDetails &&
    ((itemDetails.price_amount != null && itemDetails.price_amount > 0
      ? formatCurrencyAmount(itemDetails.price_amount, itemDetails.price_currency || 'USD')
      : '') ||
      itemDetails.price)

  const safeStoreUrl = getSafeHttpUrl(itemDetails?.product_url)
  const hasRealStoreUrl = Boolean(
    safeStoreUrl && safeStoreUrl !== 'https://wishlink.me' && safeStoreUrl !== 'https://wishlink.me/'
  )

  return (
    <main className="min-h-screen bg-cotton py-8 transition-colors sm:py-12 px-4 flex justify-center items-start selection:bg-blush/40 selection:text-ink">
      <div className="max-w-lg w-full space-y-6">
        <div className="flex items-center justify-between px-1 gap-2">
          <Link
            href="/?home=1"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-2 rounded-xl hover:bg-parchment-light min-h-[40px]"
          >
            <Home className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
            <span>Wishlink</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-spruce bg-spruce-light px-3 py-1.5 rounded-full border border-spruce/30">
            <ShieldCheck className="w-3.5 h-3.5 text-spruce" aria-hidden="true" />
            Private Token Ticket
          </span>
          <ThemeToggle />
        </div>

        <div className="paper-tag rounded-3xl p-6 sm:p-8 space-y-6 border border-parchment md-elevation-1">
          <div>
            <span className="text-[11px] font-mono text-caramel uppercase tracking-wider block mb-1">
              Reservation #{reservationId.slice(0, 8)}
            </span>
            <h1 className="text-2xl font-serif font-bold text-ink tracking-tight">
              Gift Delivery Details
            </h1>
          </div>

          {rejectedQueryToken && !token && (
            <div className="p-3.5 rounded-2xl bg-ribbon-light border border-ribbon/30 text-xs text-ribbon">
              For privacy, query-string tokens (<code>?token=</code>) are rejected so secrets never
              appear in server logs. Please use your <code>#token=…</code> link or paste your ticket
              secret below.
            </div>
          )}

          {itemDetails && ticketState !== 'invalid' && (
            <div className="p-4 rounded-2xl bg-parchment-light/50 border border-parchment flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-surface-paper border border-parchment shrink-0">
                <SafeProductImage
                  src={itemDetails.image_url}
                  alt={itemDetails.title || 'Gift item'}
                  sizes="64px"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                {itemDetails.recipient_name && (
                  <p className="text-[11px] text-slate-muted font-medium">
                    For {itemDetails.recipient_name}
                  </p>
                )}
                <h2 className="text-sm font-serif font-bold text-ink truncate">
                  {itemDetails.title || 'Reserved Gift'}
                </h2>
                <div className="flex items-center gap-3 flex-wrap">
                  {formattedItemPrice && (
                    <span className="text-xs font-mono font-semibold text-caramel tabular-nums">
                      {formattedItemPrice}
                    </span>
                  )}
                  {hasRealStoreUrl && safeStoreUrl && (
                    <a
                      href={safeStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-caramel underline underline-offset-2"
                    >
                      <span>Buy at store</span>
                      <ExternalLink className="w-3 h-3 text-caramel" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-muted">
              <RefreshCw className="w-6 h-6 animate-spin text-caramel stroke-1" aria-hidden="true" />
              <p className="text-xs">Checking ticket status…</p>
            </div>
          ) : !token ? (
            <form onSubmit={handleManualTokenSubmit} className="space-y-4">
              <div className="p-4 rounded-2xl bg-parchment-light border border-parchment text-xs text-slate-muted leading-relaxed flex items-start gap-2.5">
                <KeyRound className="w-4 h-4 text-caramel shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Open the complete URL containing <code>#token=…</code> from when you reserved, or
                  paste your private ticket URL / token below.
                </span>
              </div>
              <div>
                <label htmlFor="manual-ticket-token" className="block text-xs font-semibold text-ink mb-1">
                  Private ticket link or token
                </label>
                <input
                  id="manual-ticket-token"
                  type="text"
                  value={manualTokenInput}
                  onChange={(e) => setManualTokenInput(e.target.value)}
                  placeholder="Paste #token=… or full ticket link…"
                  spellCheck={false}
                  autoComplete="off"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-parchment bg-surface-paper text-xs font-mono text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                />
              </div>
              <button
                type="submit"
                disabled={!manualTokenInput.trim()}
                className="posh-button-primary w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[42px]"
              >
                Unlock Ticket Status
              </button>
            </form>
          ) : error ? (
            <MaterialErrorBanner
              error={error}
              onDismiss={() => setError(null)}
              onRetry={() => token && fetchStatus(token)}
              fallbackMessage="Failed to load reservation details. The ticket link may be invalid or expired."
            />
          ) : ticketState === 'approved' && address ? (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-spruce-light border border-spruce/30 text-spruce space-y-1">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                  <span>Shipping Address Approved</span>
                </div>
                <p className="text-xs leading-relaxed opacity-90">
                  {itemDetails?.recipient_name || 'The recipient'} shared these delivery details for
                  your gift. Purchase from the merchant and ship to this destination.
                </p>
                {address.expires_at && (
                  <p className="text-[11px] font-mono pt-1 opacity-85">
                    Access expires on {new Date(address.expires_at).toLocaleDateString()}
                  </p>
                )}
              </div>

              {hasRealStoreUrl && safeStoreUrl && (
                <a
                  href={safeStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="posh-button-rose w-full py-3 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <span>Buy Item on Store</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}

              <div className="p-5 rounded-2xl bg-parchment-light/60 border border-parchment space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-caramel" aria-hidden="true" />
                    <span className="text-xs font-serif font-bold text-ink">
                      {address.label || 'Destination Address'}
                    </span>
                  </div>

                  <button
                    onClick={handleCopyAddress}
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-caramel hover:text-ink cursor-pointer py-1"
                  >
                    {copiedAddress ? (
                      <Check className="w-3.5 h-3.5 text-spruce" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedAddress ? 'Copied' : 'Copy address'}</span>
                  </button>
                </div>

                <p className="text-sm text-ink whitespace-pre-wrap font-sans leading-relaxed pt-1 font-medium">
                  {address.full_address}
                </p>
              </div>

              {/* Mark Gift Sent Controls (Journey E) */}
              <div className="p-4 rounded-2xl bg-surface-paper border border-parchment space-y-3">
                <div className="space-y-1">
                  <h3 className="text-xs font-serif font-bold text-ink">
                    Already ordered or shipped this gift?
                  </h3>
                  <p className="text-[11px] text-slate-muted leading-relaxed">
                    Let the recipient know it&apos;s on the way. Marking sent seals the address on
                    this ticket and notifies the recipient (gifter-reported).
                  </p>
                </div>

                <div>
                  <label htmlFor="sent-note-input" className="sr-only">
                    Optional shipping or carrier note
                  </label>
                  <input
                    id="sent-note-input"
                    type="text"
                    maxLength={300}
                    value={sentNote}
                    onChange={(e) => setSentNote(e.target.value)}
                    placeholder="Optional note (e.g. Ordered, arriving Friday)…"
                    className="w-full px-3 py-2 rounded-xl border border-parchment bg-cotton/50 text-xs text-ink focus:outline-none focus:border-caramel min-h-[38px]"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleMarkGiftSent}
                  disabled={markingSent}
                  className="posh-button-primary w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer min-h-[42px]"
                >
                  {markingSent ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Updating…</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>I&apos;ve Sent the Gift</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-parchment-light/60 border border-parchment text-slate-muted text-xs flex items-center gap-2">
                <Lock className="w-4 h-4 text-caramel shrink-0" aria-hidden="true" />
                <span>
                  Bookmark this URL. The recipient&apos;s address is retrieved on demand via your
                  ticket token and can be revoked anytime.
                </span>
              </div>
            </div>
          ) : ticketState === 'sent_by_gifter' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-spruce-light rounded-2xl flex items-center justify-center mx-auto text-spruce border border-spruce/30">
                <Send className="w-7 h-7 stroke-[1.7]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Marked as Sent — Awaiting Delivery Confirmation
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  {sentAt
                    ? `You reported this gift sent on ${new Date(sentAt).toLocaleDateString()}. `
                    : ''}
                  The shared address has been sealed for privacy while the recipient waits for delivery.
                </p>
              </div>
            </div>
          ) : ticketState === 'completed' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-spruce-light rounded-2xl flex items-center justify-center mx-auto text-spruce border border-spruce/30">
                <CheckCircle2 className="w-7 h-7 stroke-[1.7]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Gift Received &amp; Completed
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  The recipient confirmed this gift arrived, so the shared delivery address has been
                  permanently sealed for privacy.
                </p>
              </div>
            </div>
          ) : ticketState === 'revoked' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-ribbon-light rounded-2xl flex items-center justify-center mx-auto text-ribbon border border-ribbon/30">
                <ShieldOff className="w-7 h-7 stroke-[1.7]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Address Access Revoked
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  The recipient revoked delivery address disclosure on this ticket. Contact them
                  directly or return to their wishlist if needed.
                </p>
              </div>
            </div>
          ) : ticketState === 'expired' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-caramel border border-parchment">
                <Clock className="w-7 h-7 stroke-[1.7]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Reservation Hold Expired
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  This reservation window has expired without completion, returning the item to the
                  wishlist.
                </p>
              </div>
            </div>
          ) : ticketState === 'cancelled' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-slate-muted border border-parchment">
                <XCircle className="w-7 h-7 stroke-[1.7]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">Reservation Cancelled</h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  This reservation was declined or cancelled and the item was returned to the wishlist.
                </p>
              </div>
            </div>
          ) : ticketState === 'invalid' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-ribbon-light rounded-2xl flex items-center justify-center mx-auto text-ribbon border border-ribbon/30">
                <AlertTriangle className="w-7 h-7 stroke-[1.7]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Ticket Not Found or Invalid Token
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  We could not verify this reservation ticket. Double-check that you opened the
                  complete URL including the <code>#token=…</code> fragment.
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-caramel border border-parchment">
                <Clock className="w-7 h-7 stroke-1" aria-hidden="true" />
              </div>

              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Awaiting Recipient Address
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  {itemDetails?.recipient_name || 'The recipient'} received your gift request. As
                  soon as they approve delivery details (within the 7-day hold window), they will
                  appear here.
                </p>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => token && fetchStatus(token)}
                  type="button"
                  className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Check Again</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
