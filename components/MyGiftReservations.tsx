'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Package, ExternalLink, X } from 'lucide-react'

interface Reservation {
  reservation_id: string
  access_token: string
  item_title: string
  reserved_at: string
}

const STORAGE_KEY = 'gift_reservations'

export default function MyGiftReservations() {
  const [isOpen, setIsOpen] = useState(false)
  const [reservations, setReservations] = useState<Reservation[]>([])

  useEffect(() => {
    const syncReservations = () => {
      try {
        const data = localStorage.getItem(STORAGE_KEY)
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
    window.addEventListener('storage', syncReservations)
    window.addEventListener('wishlink:reservations-updated', syncReservations)
    return () => {
      window.removeEventListener('storage', syncReservations)
      window.removeEventListener('wishlink:reservations-updated', syncReservations)
    }
  }, [])

  const handleRemoveLocalReservation = (reservationId: string) => {
    const updated = reservations.filter((r) => r.reservation_id !== reservationId)
    setReservations(updated)
    try {
      if (updated.length === 0) {
        localStorage.removeItem(STORAGE_KEY)
        setIsOpen(false)
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      }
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
        aria-label={`View ${reservations.length} locally saved gift reservations`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-ink bg-parchment-light border border-parchment hover:border-caramel/50 transition-colors cursor-pointer shadow-2xs"
      >
        <Package className="w-3.5 h-3.5 text-caramel" />
        <span>Reserved Gifts</span>
        <span className="w-4 h-4 rounded-full bg-mocha text-cotton text-[10px] flex items-center justify-center font-bold">
          {reservations.length}
        </span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 bg-surface-paper border border-parchment rounded-2xl md-elevation-3 z-50 p-2 space-y-1">
            <div className="px-3 py-2 border-b border-parchment flex items-center justify-between">
              <span className="text-xs font-serif font-bold text-ink">Gifts You Reserved</span>
              <span className="text-[10px] text-slate-muted">Saved locally</span>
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
                    <ExternalLink className="w-3.5 h-3.5 text-slate-muted group-hover:text-caramel shrink-0" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRemoveLocalReservation(res.reservation_id)}
                    aria-label={`Remove ${res.item_title} from saved list`}
                    title="Remove from saved list"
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
