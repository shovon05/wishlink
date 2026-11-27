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
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { resolveTokenFromUrl } from '@/lib/token-utils.mjs'
import { isValidUuid } from '@/lib/username-utils'
import ThemeToggle from '@/components/ThemeToggle'

type Props = {
  params: Promise<{ reservationId: string }>
}

type TicketState =
  | 'approved'
  | 'pending_approval'
  | 'revoked'
  | 'expired'
  | 'cancelled'
  | 'completed'
  | 'invalid'

export default function ReservationTrackerPage({ params }: Props) {
  const { reservationId } = use(params)
  const supabase = createClient()

  const [token, setToken] = useState<string | null>(null)
  const [ticketState, setTicketState] = useState<TicketState>('pending_approval')
  const [address, setAddress] = useState<{ label: string; full_address: string } | null>(null)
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

      if (rpcError) {
        // Fallback if migration 008 has not been applied to an older database yet
        const errCode = (rpcError as { code?: string }).code
        const errMsg = rpcError.message || ''
        if (errCode === 'PGRST202' || errMsg.includes('get_reservation_ticket_status')) {
          const fallback = await supabase.rpc('get_shared_address', {
            p_reservation_id: reservationId,
            p_access_token: tokenValue,
          })
          if (fallback.error) throw fallback.error
          if (fallback.data && fallback.data.length > 0) {
            setTicketState('approved')
            setAddress({
              label: fallback.data[0].address_label,
              full_address: fallback.data[0].full_address,
            })
          } else {
            setTicketState('pending_approval')
            setAddress(null)
          }
          return
        }
        throw rpcError
      }

      const row = Array.isArray(data) ? data[0] : data
      if (!row) {
        setTicketState('invalid')
        setAddress(null)
        return
      }

      const state = row.ticket_state as TicketState
      setTicketState(state)
      if (state === 'approved' && row.full_address) {
        setAddress({
          label: row.address_label || 'Destination Address',
          full_address: row.full_address,
        })
      } else {
        setAddress(null)
      }
    },
    [reservationId, supabase]
  )

  const fetchAddress = async (tokenValue: string) => {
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
        resolvedToken = resolveTokenFromUrl(window.location.hash, window.location.search)

        // Immediately migrate any legacy ?token= query param into #token= fragment
        // so the secret is not persisted in browser history or HTTP Referer headers.
        if (resolvedToken && window.location.search) {
          const searchParams = new URLSearchParams(window.location.search)
          if (searchParams.has('token')) {
            searchParams.delete('token')
            const remainingSearch = searchParams.toString()
            const cleanUrl = `${window.location.pathname}${remainingSearch ? `?${remainingSearch}` : ''}#token=${encodeURIComponent(resolvedToken)}`
            window.history.replaceState(null, '', cleanUrl)
          }
        }
      }

      if (!resolvedToken) {
        if (!ignore) {
          setError(
            'Access token is missing from this link. Please use the complete reservation URL provided when you reserved the gift.'
          )
          setLoading(false)
        }
        return
      }

      if (!ignore) {
        setToken(resolvedToken)
      }

      try {
        const { data, error: rpcError } = await supabase.rpc('get_reservation_ticket_status', {
          p_reservation_id: reservationId,
          p_access_token: resolvedToken,
        })

        if (ignore) return

        if (rpcError) {
          const errCode = (rpcError as { code?: string }).code
          const errMsg = rpcError.message || ''
          if (errCode === 'PGRST202' || errMsg.includes('get_reservation_ticket_status')) {
            const fallback = await supabase.rpc('get_shared_address', {
              p_reservation_id: reservationId,
              p_access_token: resolvedToken,
            })
            if (ignore) return
            if (fallback.error) {
              setError(fallback.error)
              return
            }
            if (fallback.data && fallback.data.length > 0) {
              setTicketState('approved')
              setAddress({
                label: fallback.data[0].address_label,
                full_address: fallback.data[0].full_address,
              })
            } else {
              setTicketState('pending_approval')
              setAddress(null)
            }
            return
          }
          setError(rpcError)
          return
        }

        const row = Array.isArray(data) ? data[0] : data
        if (!row) {
          setTicketState('invalid')
          setAddress(null)
          return
        }

        const state = row.ticket_state as TicketState
        setTicketState(state)
        if (state === 'approved' && row.full_address) {
          setAddress({
            label: row.address_label || 'Destination Address',
            full_address: row.full_address,
          })
        } else {
          setAddress(null)
        }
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
  }, [reservationId, supabase])

  const handleCopyAddress = async () => {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address.full_address)
      setCopiedAddress(true)
      setTimeout(() => setCopiedAddress(false), 2000)
    } catch {
      // Fallback
    }
  }

  return (
    <main className="min-h-screen bg-cotton py-8 transition-colors sm:py-12 px-4 flex justify-center items-start selection:bg-blush/40 selection:text-ink">
      <div className="max-w-lg w-full space-y-6">

        {/* Top Bar */}
        <div className="flex items-center justify-between px-1 gap-2">
          <Link
            href="/?home=1"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-2 rounded-xl hover:bg-parchment-light min-h-[40px]"
          >
            <Home className="w-3.5 h-3.5 text-caramel" />
            <span>Wishlink</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-spruce bg-spruce-light px-3 py-1.5 rounded-full border border-spruce/30">
            <ShieldCheck className="w-3.5 h-3.5 text-spruce" />
            Private Token Ticket
          </span>
          <ThemeToggle />
        </div>

        {/* Delivery Card */}
        <div className="paper-tag rounded-3xl p-6 sm:p-8 space-y-6 border border-parchment md-elevation-1">

          <div>
            <span className="text-[11px] font-mono text-caramel uppercase tracking-wider block mb-1">
              Reservation #{reservationId.slice(0, 8)}
            </span>
            <h1 className="text-2xl font-serif font-bold text-ink tracking-tight">
              Gift Delivery Details
            </h1>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-muted">
              <RefreshCw className="w-6 h-6 animate-spin text-caramel stroke-1" />
              <p className="text-xs">Checking ticket status...</p>
            </div>
          ) : error ? (
            <MaterialErrorBanner
              error={error}
              onDismiss={() => setError(null)}
              onRetry={() => token && fetchAddress(token)}
              fallbackMessage="Failed to load reservation details. The ticket link may be invalid or expired."
            />
          ) : ticketState === 'approved' && address ? (
            <div className="space-y-5">
              {/* Address Unlocked Banner */}
              <div className="p-4 rounded-2xl bg-spruce-light border border-spruce/30 text-spruce space-y-1">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Shipping Address Approved</span>
                </div>
                <p className="text-xs leading-relaxed opacity-90">
                  The recipient shared this delivery address for your reserved gift. You can now purchase the item from the merchant and ship it here.
                </p>
              </div>

              {/* Address Display Box */}
              <div className="p-5 rounded-2xl bg-parchment-light/60 border border-parchment space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-caramel" />
                    <span className="text-xs font-serif font-bold text-ink">
                      {address.label || 'Destination Address'}
                    </span>
                  </div>

                  <button
                    onClick={handleCopyAddress}
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-caramel hover:text-ink cursor-pointer py-1"
                  >
                    {copiedAddress ? <Check className="w-3.5 h-3.5 text-spruce" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedAddress ? 'Copied' : 'Copy address'}</span>
                  </button>
                </div>

                <p className="text-sm text-ink whitespace-pre-wrap font-sans leading-relaxed pt-1 font-medium">
                  {address.full_address}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-parchment-light/60 border border-parchment text-slate-muted text-xs flex items-center gap-2">
                <Lock className="w-4 h-4 text-caramel shrink-0" />
                <span>Bookmark this URL. The recipient&apos;s address is only visible through your secure token.</span>
              </div>
            </div>
          ) : ticketState === 'completed' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-spruce-light rounded-2xl flex items-center justify-center mx-auto text-spruce border border-spruce/30">
                <CheckCircle2 className="w-7 h-7 stroke-[1.7]" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Gift Received &amp; Completed
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  The recipient marked this gift as received, so the shared delivery address has been automatically sealed for privacy.
                </p>
              </div>
            </div>
          ) : ticketState === 'revoked' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-ribbon-light rounded-2xl flex items-center justify-center mx-auto text-ribbon border border-ribbon/30">
                <ShieldOff className="w-7 h-7 stroke-[1.7]" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Address Access Revoked
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  The recipient revoked delivery address disclosure on this ticket. Contact them directly or return to their wishlist if needed.
                </p>
              </div>
            </div>
          ) : ticketState === 'expired' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-caramel border border-parchment">
                <Clock className="w-7 h-7 stroke-[1.7]" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Reservation Hold Expired
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  This 7-day reservation window has expired without dispatch completion, returning the item to the public registry.
                </p>
              </div>
            </div>
          ) : ticketState === 'cancelled' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-slate-muted border border-parchment">
                <XCircle className="w-7 h-7 stroke-[1.7]" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Reservation Cancelled
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  This reservation has been cancelled and the item was returned to the wishlist.
                </p>
              </div>
            </div>
          ) : ticketState === 'invalid' ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-ribbon-light rounded-2xl flex items-center justify-center mx-auto text-ribbon border border-ribbon/30">
                <AlertTriangle className="w-7 h-7 stroke-[1.7]" />
              </div>
              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Ticket Not Found or Invalid Token
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  We could not verify this reservation ticket. Double-check that you opened the complete URL including the `#token=...` fragment.
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-caramel border border-parchment">
                <Clock className="w-7 h-7 stroke-1" />
              </div>

              <div className="space-y-1.5 max-w-sm mx-auto">
                <h3 className="text-base font-serif font-bold text-ink">
                  Awaiting Recipient Address
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  The recipient received a notification of your gift reservation. As soon as they select their preferred shipping destination, it will appear here.
                </p>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => token && fetchAddress(token)}
                  type="button"
                  className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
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
