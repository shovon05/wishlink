'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import SafeProductImage from '@/components/SafeProductImage'
import {
  Bell,
  MapPin,
  CheckCircle2,
  Gift,
  EyeOff,
  Loader2,
  X,
  Check,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { formatCurrencyAmount } from '@/lib/currency'

interface AddressItem {
  id: string
  label: string | null
  full_address: string
  priority: number
}

interface NotificationRecord {
  id: string
  user_id: string
  reservation_id: string
  created_at: string
  read_at: string | null
  isNew?: boolean
  gift_reservations?: {
    id: string
    is_anonymous: boolean
    gifter_contact: string | null
    status: string
    shared_address_id: string | null
    wishlist_items?: {
      id: string
      title: string | null
      image_url: string | null
      price: string | null
      price_amount?: number | null
      price_currency?: string | null
    }
  }
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [addresses, setAddresses] = useState<AddressItem[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [surpriseMode, setSurpriseMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [actionError, setActionError] = useState<unknown | null>(null)
  const [actionSuccess, setActionSuccess] = useState('')
  const [busyReservationId, setBusyReservationId] = useState<string | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)

  const [shareModalResId, setShareModalResId] = useState<string | null>(null)
  const [selectedAddressId, setSelectedAddressId] = useState<string>('')
  const [approvingModal, setApprovingModal] = useState(false)

  const supabase = createClient()

  const flashSuccess = (msg: string) => {
    setActionSuccess(msg)
    setTimeout(() => setActionSuccess(''), 3200)
  }

  useEffect(() => {
    if (!shareModalResId) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !approvingModal) setShareModalResId(null)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [shareModalResId, approvingModal])

  useEffect(() => {
    const initData = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser()
        if (authError || !user) return
        setUserId(user.id)

        const { data: profile } = await supabase
          .from('profiles')
          .select('surprise_mode')
          .eq('id', user.id)
          .maybeSingle()

        if (profile) {
          setSurpriseMode(Boolean(profile.surprise_mode))
        }

        const { data: addrs, error: addrError } = await supabase
          .from('addresses')
          .select('*')
          .eq('user_id', user.id)
          .order('priority', { ascending: true })

        if (addrError) {
          setActionError(addrError)
        } else if (addrs) {
          setAddresses(addrs)
          if (addrs.length > 0) setSelectedAddressId(addrs[0].id)
        }

        const { data: notifs, error: notifError } = await supabase
          .from('notifications')
          .select(
            `
            *,
            gift_reservations (
              *,
              wishlist_items (*)
            )
          `
          )
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })

        if (notifError) {
          setActionError(notifError)
        } else if (notifs) {
          setNotifications(notifs as unknown as NotificationRecord[])
        }

        setLoading(false)

        const { error: readErr } = await supabase
          .from('notifications')
          .update({ read_at: new Date().toISOString() })
          .eq('user_id', user.id)
          .is('read_at', null)

        if (!readErr) {
          window.dispatchEvent(new Event('wishlink:notifications-read'))
        }
      } catch (err) {
        setActionError(err)
        setLoading(false)
      }
    }

    initData()
  }, [supabase])

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel('realtime_notifs')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        async (payload) => {
          const { data } = await supabase
            .from('notifications')
            .select(`*, gift_reservations(*, wishlist_items(*))`)
            .eq('id', payload.new.id)
            .single()

          if (data) {
            // Leave realtime notifications unread until the user acknowledges them
            const formatted = { ...data, isNew: true } as unknown as NotificationRecord
            setNotifications((prev) => [formatted, ...prev])
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, supabase])

  const handleMarkNotificationRead = async (notificationId: string) => {
    const timestamp = new Date().toISOString()
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read_at: timestamp, isNew: false } : n))
    )
    try {
      const { error: updateErr } = await supabase
        .from('notifications')
        .update({ read_at: timestamp })
        .eq('id', notificationId)
      if (!updateErr) {
        window.dispatchEvent(new Event('wishlink:notifications-read'))
      }
    } catch {
      // Non-blocking UI acknowledgement
    }
  }

  const handleApproveDisclosure = async () => {
    if (!shareModalResId || !selectedAddressId || approvingModal) return
    setActionError(null)
    setApprovingModal(true)

    try {
      const { error: approveError } = await supabase.rpc('approve_gift_disclosure', {
        p_reservation_id: shareModalResId,
        p_address_id: selectedAddressId,
      })

      if (approveError) {
        setActionError(approveError)
        return
      }

      setNotifications((prev) =>
        prev.map((n) =>
          n.reservation_id === shareModalResId
            ? {
                ...n,
                gift_reservations: n.gift_reservations
                  ? { ...n.gift_reservations, shared_address_id: selectedAddressId }
                  : undefined,
              }
            : n
        )
      )
      setShareModalResId(null)
      flashSuccess('Delivery address unlocked on the gifter ticket.')
    } catch (err) {
      setActionError(err)
    } finally {
      setApprovingModal(false)
    }
  }

  const handleRevokeDisclosure = async (reservationId: string) => {
    setActionError(null)
    setBusyReservationId(reservationId)
    try {
      const { error: revokeError } = await supabase.rpc('revoke_gift_disclosure', {
        p_reservation_id: reservationId,
      })

      if (revokeError) {
        setActionError(revokeError)
        return
      }

      setNotifications((prev) =>
        prev.map((n) =>
          n.reservation_id === reservationId
            ? {
                ...n,
                gift_reservations: n.gift_reservations
                  ? { ...n.gift_reservations, shared_address_id: null }
                  : undefined,
              }
            : n
        )
      )
      flashSuccess('Address disclosure revoked.')
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyReservationId(null)
    }
  }

  const handleDeclineRequest = async (reservationId: string) => {
    setActionError(null)
    setBusyReservationId(reservationId)
    try {
      const { error: declineError } = await supabase.rpc('decline_gift_reservation', {
        p_reservation_id: reservationId,
      })

      if (declineError) {
        setActionError(declineError)
        return
      }

      setNotifications((prev) =>
        prev.map((n) =>
          n.reservation_id === reservationId
            ? {
                ...n,
                gift_reservations: n.gift_reservations
                  ? { ...n.gift_reservations, status: 'cancelled' }
                  : undefined,
              }
            : n
        )
      )
      flashSuccess('Reservation declined and item returned to available.')
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyReservationId(null)
    }
  }

  const handleRpcAction = async (
    rpcName: 'complete_gift_reservation' | 'cancel_gift_reservation',
    reservationId: string,
    newStatus: string
  ) => {
    setActionError(null)
    setConfirmCancelId(null)
    setBusyReservationId(reservationId)
    try {
      const { error: rpcError } = await supabase.rpc(rpcName, { p_reservation_id: reservationId })
      if (rpcError) {
        setActionError(rpcError)
        return
      }

      setNotifications((prev) =>
        prev.map((n) =>
          n.reservation_id === reservationId
            ? {
                ...n,
                gift_reservations: n.gift_reservations
                  ? { ...n.gift_reservations, status: newStatus }
                  : undefined,
              }
            : n
        )
      )
      flashSuccess(
        newStatus === 'completed'
          ? 'Marked gift as received and purged temporary address link.'
          : 'Reservation cancelled and item made available again.'
      )
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyReservationId(null)
    }
  }

  const isMfaError =
    Boolean(actionError) &&
    typeof actionError === 'object' &&
    actionError !== null &&
    (String((actionError as { code?: unknown }).code || '') === '42501' ||
      String((actionError as { message?: unknown }).message || '').toLowerCase().includes('aal2') ||
      String((actionError as { message?: unknown }).message || '').toLowerCase().includes('mfa'))

  return (
    <div className="space-y-6 relative max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
          Gifting Requests &amp; Activity
        </h1>
        <p className="text-xs sm:text-sm text-slate-muted mt-0.5">
          Review incoming gift requests and decide which delivery address to approve for each
          gifter.
        </p>
      </div>

      {Boolean(actionError) && (
        <div className="space-y-2">
          <MaterialErrorBanner
            error={actionError}
            onDismiss={() => setActionError(null)}
            fallbackMessage="Unable to process gifting request on the database."
          />
          {isMfaError && (
            <div className="px-4 py-2.5 rounded-xl bg-[#FFF8DF] dark:bg-[#2B2718] border border-[#FAC846]/60 text-xs flex items-center justify-between gap-3">
              <span className="text-ink font-medium">
                Approving address sharing requires an AAL2 verified session when 2FA is active.
              </span>
              <Link
                href="/mfa-challenge?next=/dashboard/notifications"
                className="font-bold text-ribbon underline shrink-0"
              >
                Verify 2FA session
              </Link>
            </div>
          )}
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 rounded-2xl bg-spruce-light border border-spruce/35 text-xs font-semibold text-spruce flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {loading ? (
        <div className="paper-tag rounded-3xl p-12 text-center text-slate-muted text-xs border border-parchment md-elevation-1">
          Loading requests...
        </div>
      ) : notifications.length === 0 ? (
        <div className="paper-tag rounded-3xl p-12 text-center space-y-3 border border-parchment md-elevation-1">
          <div className="w-12 h-12 rounded-2xl bg-parchment-light border border-parchment flex items-center justify-center mx-auto text-caramel">
            <Bell className="w-6 h-6 stroke-1" />
          </div>
          <h3 className="text-base font-serif font-bold text-ink">No gift activity yet</h3>
          <p className="text-xs text-slate-muted max-w-sm mx-auto leading-relaxed">
            When someone reserves an item from your public wishlist, you will be notified here to
            review their request and approve a delivery destination.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {notifications.map((n) => {
            const res = n.gift_reservations
            const item = res?.wishlist_items
            const isUnread = !n.read_at || Boolean(n.isNew)
            const isBusy = Boolean(res?.id && busyReservationId === res.id)
            const gifterLabel = res?.is_anonymous
              ? 'Anonymous gifter'
              : res?.gifter_contact?.trim() || 'A friend'

            const itemPrice =
              item?.price_amount != null && item.price_amount > 0
                ? formatCurrencyAmount(item.price_amount, item.price_currency || 'USD')
                : item?.price

            return (
              <div
                key={n.id}
                className={`paper-tag rounded-2xl p-4 sm:p-5 transition-all border border-parchment md-elevation-1 ${
                  isUnread ? 'ring-1 ring-[#FAC846]/60 bg-parchment-light/30' : ''
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-xl overflow-hidden relative border border-parchment bg-parchment-light shrink-0">
                    {surpriseMode ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[#FFF8DF] dark:bg-[#2B2718] text-ink p-1 text-center">
                        <Gift className="w-5 h-5 stroke-[1.8] text-ribbon" />
                        <span className="text-[9px] font-bold uppercase tracking-tight mt-0.5">
                          Surprise
                        </span>
                      </div>
                    ) : (
                      <SafeProductImage
                        src={item?.image_url}
                        alt={item?.title || 'Gift item'}
                        sizes="64px"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <div className="flex items-center gap-2 min-w-0">
                        {isUnread && (
                          <span className="bg-[#FF7D2D] text-[#142530] text-[10px] font-bold px-2 py-0.5 rounded-full uppercase shrink-0">
                            New
                          </span>
                        )}
                        <p className="font-serif font-bold text-sm text-ink truncate">
                          {gifterLabel} requested to send this gift
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => handleMarkNotificationRead(n.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-spruce hover:underline cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Mark read</span>
                          </button>
                        )}
                        <span className="text-[11px] text-slate-muted font-mono">
                          {new Date(n.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-muted mt-1 flex items-center gap-2 flex-wrap">
                      {surpriseMode ? (
                        <span className="inline-flex items-center gap-1.5 text-caramel font-medium">
                          <EyeOff className="w-3.5 h-3.5 text-caramel shrink-0" />
                          <span>A gift on your wishlist (title hidden by Surprise Mode)</span>
                        </span>
                      ) : (
                        <>
                          <span>Item: &ldquo;{item?.title || 'Untitled item'}&rdquo;</span>
                          {itemPrice && (
                            <span className="font-mono font-semibold text-ink">({itemPrice})</span>
                          )}
                        </>
                      )}
                    </div>

                    {res?.status === 'active' && (
                      <div className="mt-3.5 pt-3 border-t border-parchment flex flex-wrap items-center justify-between gap-3">
                        {!res.shared_address_id ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              onClick={() => setShareModalResId(res.id)}
                              disabled={isBusy}
                              type="button"
                              className="posh-button-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer shadow-xs min-h-[40px]"
                            >
                              <MapPin className="w-3.5 h-3.5 text-[#FAC846] dark:text-[#142530]" />
                              <span>Approve and share</span>
                            </button>
                            <button
                              onClick={() => handleDeclineRequest(res.id)}
                              disabled={isBusy}
                              type="button"
                              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-muted hover:text-ribbon hover:bg-ribbon-light border border-parchment transition-colors cursor-pointer min-h-[40px] inline-flex items-center gap-1.5"
                            >
                              {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>Decline request</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                            <div className="flex items-center gap-2">
                              <span className="text-spruce text-xs font-semibold inline-flex items-center gap-1.5 bg-spruce-light px-3 py-1.5 rounded-full border border-spruce/30">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Address approved</span>
                              </span>
                              <button
                                onClick={() => handleRevokeDisclosure(res.id)}
                                disabled={isBusy}
                                type="button"
                                className="text-[11px] font-semibold text-slate-muted hover:text-ribbon underline cursor-pointer py-1"
                              >
                                {isBusy ? 'Revoking...' : 'Revoke access'}
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                onClick={() =>
                                  handleRpcAction('complete_gift_reservation', res.id, 'completed')
                                }
                                disabled={isBusy}
                                type="button"
                                className="px-3 py-2 rounded-xl text-xs font-semibold bg-surface-paper border border-parchment text-ink hover:bg-parchment-light transition-colors cursor-pointer min-h-[36px]"
                              >
                                Mark received
                              </button>

                              {confirmCancelId === res.id ? (
                                <div className="flex items-center gap-1 bg-ribbon-light p-1 rounded-xl border border-ribbon/35">
                                  <span className="text-[11px] text-ribbon font-semibold px-1.5">
                                    Cancel reservation?
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRpcAction('cancel_gift_reservation', res.id, 'cancelled')
                                    }
                                    disabled={isBusy}
                                    className="px-2 py-1 rounded-lg bg-[#FF7D2D] text-[#142530] text-[10px] font-bold hover:bg-[#FF8F4A] cursor-pointer"
                                  >
                                    Yes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelId(null)}
                                    className="px-2 py-1 rounded-lg bg-surface-paper text-ink text-[10px] font-semibold border border-parchment cursor-pointer"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setConfirmCancelId(res.id)}
                                  disabled={isBusy}
                                  type="button"
                                  className="px-2.5 py-2 rounded-xl text-xs font-medium text-slate-muted hover:text-ribbon transition-colors cursor-pointer min-h-[36px]"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {res?.status === 'completed' && (
                      <span className="inline-block mt-3 text-xs font-semibold badge-olivine px-3 py-1 rounded-full border border-[#A0C382]">
                        Gift Received
                      </span>
                    )}

                    {res?.status === 'cancelled' && (
                      <span className="inline-block mt-3 text-xs font-medium text-ribbon bg-ribbon-light px-3 py-1 rounded-full border border-ribbon/30">
                        Request Declined / Cancelled
                      </span>
                    )}

                    {res?.status === 'expired' && (
                      <span className="inline-block mt-3 text-xs font-medium text-slate-muted bg-parchment-light px-3 py-1 rounded-full border border-parchment">
                        Reservation Hold Expired
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Share Address Modal */}
      {shareModalResId && (
        <div
          className="fixed inset-0 bg-[#101D25]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          onClick={() => !approvingModal && setShareModalResId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="approve-address-heading"
            onClick={(e) => e.stopPropagation()}
            className="paper-tag rounded-3xl p-6 sm:p-7 max-w-md w-full md-elevation-4 space-y-4 border border-parchment transition-all"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="approve-address-heading" className="text-lg font-serif font-bold text-ink">
                  Approve and Share Delivery Address
                </h3>
                <p className="text-xs text-slate-muted mt-1 leading-relaxed">
                  Choose which saved destination to share with this gifter. Once approved, they can
                  view this address on their private ticket. You may revoke access anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalResId(null)}
                disabled={approvingModal}
                aria-label="Close modal"
                className="p-1.5 rounded-xl text-slate-muted hover:text-ink hover:bg-parchment-light cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {addresses.length === 0 ? (
              <div className="p-3.5 rounded-2xl bg-ribbon-light border border-ribbon/30 text-ribbon text-xs space-y-2">
                <p>You don&apos;t have any shipping addresses saved yet.</p>
                <Link
                  href="/dashboard/addresses"
                  className="font-semibold underline inline-block py-1"
                >
                  Add a delivery address first
                </Link>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-slate-muted block">
                  Select destination:
                </label>
                <select
                  value={selectedAddressId}
                  onChange={(e) => setSelectedAddressId(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel cursor-pointer min-h-[44px]"
                >
                  {addresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label || 'Home'} — {a.full_address.slice(0, 36)}...
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-parchment">
              <button
                onClick={() => setShareModalResId(null)}
                disabled={approvingModal}
                type="button"
                className="px-4 py-2.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors cursor-pointer min-h-[40px]"
              >
                Cancel
              </button>
              <button
                onClick={handleApproveDisclosure}
                disabled={addresses.length === 0 || approvingModal}
                type="button"
                className="posh-button-primary disabled:opacity-50 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[40px] inline-flex items-center gap-1.5"
              >
                {approvingModal && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{approvingModal ? 'Approving...' : 'Approve and share'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
