'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Package, ExternalLink, X, Trash2 } from 'lucide-react'

interface Reservation {
  reservation_id: string
  access_token: string
  item_title: string
  reserved_at: string
}

export const SESSION_RESERVATIONS_KEY = 'wishlink_session_reservations'
const LEGACY_LOCAL_KEY = 'gift_reservations'

export default function MyGiftReservations() {
  const [isOpen, setIsOpen] = useState(false)
  const [reservations, setReservations] = useState<Reservation[]>([])

  useEffect(() => {
    const syncReservations = () => {
      try {
        // Scrub legacy permanent localStorage bearer tokens if present
        if (localStorage.getItem(LEGACY_LOCAL_KEY)) {
          localStorage.removeItem(LEGACY_LOCAL_KEY)
        }

        const data = sessionStorage.getItem(SESSION_RESERVATIONS_KEY)
        if (!data) {
          setReservations([])
          return
        }
        const parsed = JSON.parse(data)
        if (Array.isArray(parsed)) {
          setReservations(
            parsed.filter(
              (r): r is Reservation =>
                Boolean(r && typeof r.reservation_id === 'string' && typeof r.access_token === 'string')
            )
          )
        } else {
          setReservations([])
        }
      } catch {
        setReservations([])
      }
    }

    syncReservations()
    window.addEventListener('wishlink:reservations-updated', syncReservations)
    return () => {
      window.removeEventListener('wishlink:reservations-updated', syncReservations)
    }
  }, [])

  const handleRemoveSessionReservation = (reservationId: string) => {
    const updated = reservations.filter((r) => r.reservation_id !== reservationId)
    setReservations(updated)
    try {
      if (updated.length === 0) {
        sessionStorage.removeItem(SESSION_RESERVATIONS_KEY)
        setIsOpen(false)
      } else {
        sessionStorage.setItem(SESSION_RESERVATIONS_KEY, JSON.stringify(updated))
      }
      window.dispatchEvent(new Event('wishlink:reservations-updated'))
    } catch {
      // Ignore storage failures
    }
  }

  const handleClearAll = () => {
    setReservations([])
    setIsOpen(false)
    try {
      sessionStorage.removeItem(SESSION_RESERVATIONS_KEY)
      window.dispatchEvent(new Event('wishlink:reservations-updated'))
    } catch {
      // Ignore storage failures
    }
  }

  if (reservations.length === 0) return null

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        aria-expanded={isOpen}
        aria-label={`View ${reservations.length} session gift reservations`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-ink bg-parchment-light border border-parchment hover:border-caramel/50 transition-colors cursor-pointer shadow-2xs"
      >
        <Package className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
        <span>Reserved Gifts</span>
        <span className="w-4 h-4 rounded-full bg-mocha text-cotton text-[10px] flex items-center justify-center font-bold tabular-nums">
          {reservations.length}
        </span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 bg-surface-paper border border-parchment rounded-2xl md-elevation-3 z-50 p-2 space-y-1">
            <div className="px-3 py-2 border-b border-parchment flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-serif font-bold text-ink block">Gifts You Reserved</span>
                <span className="text-[10px] text-slate-muted">Session-only (cleared on close)</span>
              </div>
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-muted hover:text-ribbon cursor-pointer px-1.5 py-1 rounded-lg hover:bg-ribbon-light"
                title="Clear session tickets"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1 p-1">
              {reservations.map((res) => (
                <div
                  key={res.reservation_id}
                  className="flex items-center gap-1 rounded-xl hover:bg-parchment-light transition-colors pr-1.5 group"
                >
                  <Link
                    href={`/reservations/${res.reservation_id}#token=${res.access_token}`}
                    onClick={() => setIsOpen(false)}
                    className="flex-1 min-w-0 flex items-center justify-between p-2.5"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-medium text-ink truncate group-hover:text-ribbon transition-colors">
                        {res.item_title}
                      </p>
                      <p className="text-[10px] text-slate-muted mt-0.5">
                        Reserved {new Date(res.reserved_at).toLocaleDateString()}
                      </p>
                    </div>
                    <ExternalLink
                      className="w-3.5 h-3.5 text-slate-muted group-hover:text-caramel shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRemoveSessionReservation(res.reservation_id)}
                    aria-label={`Remove ${res.item_title} from session list`}
                    title="Remove from session list"
                    className="p-1.5 rounded-lg text-slate-muted hover:text-ribbon hover:bg-ribbon-light transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
