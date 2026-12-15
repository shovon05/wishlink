'use client'

import { useEffect, useState, useMemo } from 'react'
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
  Send,
  ShieldAlert,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { formatCurrencyAmount } from '@/lib/currency'
import {
  compileFormattedAddress,
  DEFAULT_SHARED_FIELDS,
  SharedFieldsConfig,
  StructuredAddressInput,
} from '@/lib/privacy'

interface AddressItem extends StructuredAddressInput {
  id: string
  label: string | null
  full_address: string
  priority: number
}

interface NotificationRecord {
  id: string
  user_id: string
  reservation_id: string
  notification_type?: string
  created_at: string
  read_at: string | null
  isNew?: boolean
  gift_reservations?: {
    id: string
    is_anonymous: boolean
    gifter_contact: string | null
    status: string
    shared_address_id: string | null
    sent_at?: string | null
    sent_note?: string | null
    disclosure_expires_at?: string | null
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

const PAGE_SIZE = 30

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [addresses, setAddresses] = useState<AddressItem[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [surpriseMode, setSurpriseMode] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [actionError, setActionError] = useState<unknown | null>(null)
  const [actionSuccess, setActionSuccess] = useState('')
  const [busyReservationId, setBusyReservationId] = useState<string | null>(null)
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null)

  const [shareModalNotif, setShareModalNotif] = useState<NotificationRecord | null>(null)
  const [selectedAddressId, setSelectedAddressId] = useState<string>('')
  const [sharedFields, setSharedFields] = useState<SharedFieldsConfig>(DEFAULT_SHARED_FIELDS)
  const [durationDays, setDurationDays] = useState<number>(14)
  const [approvingModal, setApprovingModal] = useState(false)

  const supabase = createClient()

  const flashSuccess = (msg: string) => {
    setActionSuccess(msg)
    setTimeout(() => setActionSuccess(''), 3500)
  }

  useEffect(() => {
    if (!shareModalNotif) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !approvingModal) setShareModalNotif(null)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [shareModalNotif, approvingModal])

  useEffect(() => {
    let active = true
    const initData = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser()

        if (authError || !user) {
          if (active) {
            setActionError('Please sign in to view gifting requests.')
            setLoading(false)
          }
          return
        }

        if (!active) return
        setUserId(user.id)

        const [{ data: profile }, { data: addrs, error: addrError }, { data: notifs, count, error: notifError }] =
          await Promise.all([
            supabase.from('profiles').select('surprise_mode').eq('id', user.id).maybeSingle(),
            supabase
              .from('addresses')
              .select(
                'id, label, full_address, recipient_name, street_line_1, street_line_2, city, region, postal_code, country, phone, delivery_notes, priority'
              )
              .eq('user_id', user.id)
              .order('priority', { ascending: true }),
            supabase
              .from('notifications')
              .select(
                `
                id, user_id, reservation_id, notification_type, created_at, read_at,
                gift_reservations (
                  id, is_anonymous, gifter_contact, status, shared_address_id, sent_at, sent_note, disclosure_expires_at,
                  wishlist_items (
                    id, title, image_url, price, price_amount, price_currency
                  )
                )
              `,
                { count: 'exact' }
              )
              .eq('user_id', user.id)
              .order('created_at', { ascending: false })
              .range(0, PAGE_SIZE - 1),
          ])

        if (!active) return

        if (profile) {
          setSurpriseMode(Boolean(profile.surprise_mode))
        }

        if (addrError) {
          setActionError(addrError)
        } else if (addrs) {
          setAddresses(addrs as AddressItem[])
          if (addrs.length > 0) setSelectedAddressId(addrs[0].id)
        }

        if (notifError) {
          setActionError(notifError)
        } else if (notifs) {
          setNotifications(notifs as unknown as NotificationRecord[])
          setTotalCount(count ?? notifs.length)
        }
      } catch (err) {
        if (active) setActionError(err)
      } finally {
        if (active) setLoading(false)
      }
    }

    initData()
    return () => {
      active = false
    }
  }, [supabase])

  useEffect(() => {
    if (!userId) return

    const channel = supabase
      .channel(`realtime_notifs_${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        async (payload) => {
          const { data } = await supabase
            .from('notifications')
            .select(
              `
              id, user_id, reservation_id, notification_type, created_at, read_at,
              gift_reservations (
                id, is_anonymous, gifter_contact, status, shared_address_id, sent_at, sent_note, disclosure_expires_at,
                wishlist_items (
                  id, title, image_url, price, price_amount, price_currency
                )
              )
            `
            )
            .eq('id', payload.new.id)
            .maybeSingle()

          if (data) {
            const formatted = { ...data, isNew: true } as unknown as NotificationRecord
            setNotifications((prev) => {
              if (prev.some((existing) => existing.id === formatted.id)) return prev
              return [formatted, ...prev]
            })
            setTotalCount((c) => c + 1)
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

  const handleMarkAllRead = async () => {
    if (!userId) return
    const timestamp = new Date().toISOString()
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || timestamp, isNew: false })))
    try {
      const { error: readErr } = await supabase
        .from('notifications')
        .update({ read_at: timestamp })
        .eq('user_id', userId)
        .is('read_at', null)
      if (!readErr) {
        window.dispatchEvent(new Event('wishlink:notifications-read'))
      }
    } catch {
      // Ignore
    }
  }

  const handleLoadMore = async () => {
    if (!userId || loadingMore) return
    setLoadingMore(true)
    try {
      const { data: more, error } = await supabase
        .from('notifications')
        .select(
          `
          id, user_id, reservation_id, notification_type, created_at, read_at,
          gift_reservations (
            id, is_anonymous, gifter_contact, status, shared_address_id, sent_at, sent_note, disclosure_expires_at,
            wishlist_items (
              id, title, image_url, price, price_amount, price_currency
            )
          )
        `
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(notifications.length, notifications.length + PAGE_SIZE - 1)

      if (error) {
        setActionError(error)
      } else if (more) {
        setNotifications((prev) => {
          const seen = new Set(prev.map((n) => n.id))
          const appended = [...prev]
          for (const item of more as unknown as NotificationRecord[]) {
            if (!seen.has(item.id)) appended.push(item)
          }
          return appended
        })
      }
    } finally {
      setLoadingMore(false)
    }
  }

  const callDecisionApi = async (
    reservationId: string,
    payload: Record<string, unknown>
  ) => {
    const res = await fetch(`/api/reservations/${reservationId}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string }
    if (!res.ok) {
      const err = new Error(body.error || 'Unable to process gifting request.')
      if (body.code) Object.assign(err, { code: body.code })
      throw err
    }
  }

  const handleApproveDisclosure = async () => {
    if (!shareModalNotif || !selectedAddressId || approvingModal) return
    const reservationId = shareModalNotif.reservation_id
    setActionError(null)
    setApprovingModal(true)

    try {
      await callDecisionApi(reservationId, {
        action: 'approve',
        address_id: selectedAddressId,
        shared_fields: sharedFields,
        duration_days: durationDays,
      })

      setNotifications((prev) =>
        prev.map((n) =>
          n.reservation_id === reservationId
            ? {
                ...n,
                gift_reservations: n.gift_reservations
                  ? { ...n.gift_reservations, shared_address_id: selectedAddressId }
                  : undefined,
              }
            : n
        )
      )
      await handleMarkNotificationRead(shareModalNotif.id)
      setShareModalNotif(null)
      flashSuccess('Selected delivery details unlocked on the gifter ticket.')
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
      await callDecisionApi(reservationId, { action: 'revoke' })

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
      flashSuccess('Address disclosure revoked immediately.')
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyReservationId(null)
    }
  }

  const handleDeclineRequest = async (notif: NotificationRecord) => {
    const reservationId = notif.reservation_id
    setActionError(null)
    setBusyReservationId(reservationId)
    try {
      await callDecisionApi(reservationId, { action: 'decline' })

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
      await handleMarkNotificationRead(notif.id)
      flashSuccess('Reservation declined and item returned to available.')
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyReservationId(null)
    }
  }

  const handleLifecycleAction = async (
    notif: NotificationRecord,
    action: 'complete' | 'cancel',
    newStatus: string
  ) => {
    const reservationId = notif.reservation_id
    setActionError(null)
    setConfirmCancelId(null)
    setBusyReservationId(reservationId)
    try {
      await callDecisionApi(reservationId, { action })

      setNotifications((prev) =>
        prev.map((n) =>
          n.reservation_id === reservationId
            ? {
                ...n,
                gift_reservations: n.gift_reservations
                  ? { ...n.gift_reservations, status: newStatus, shared_address_id: null }
                  : undefined,
              }
            : n
        )
      )
      await handleMarkNotificationRead(notif.id)
      flashSuccess(
        newStatus === 'completed'
          ? 'Marked gift as received and sealed delivery snapshot.'
          : 'Reservation cancelled and item made available again.'
      )
    } catch (err) {
      setActionError(err)
    } finally {
      setBusyReservationId(null)
    }
  }

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === selectedAddressId) || null,
    [addresses, selectedAddressId]
  )

  const previewAddressText = useMemo(() => {
    if (!selectedAddress) return ''
    return compileFormattedAddress(selectedAddress, sharedFields)
  }, [selectedAddress, sharedFields])

  const unreadCount = notifications.filter((n) => !n.read_at || n.isNew).length

  const isMfaError =
    Boolean(actionError) &&
    typeof actionError === 'object' &&
    actionError !== null &&
    (String((actionError as { code?: unknown }).code || '') === '42501' ||
      String((actionError as { message?: unknown }).message || '').toLowerCase().includes('aal2') ||
      String((actionError as { message?: unknown }).message || '').toLowerCase().includes('mfa'))

  return (
    <div className="space-y-6 relative max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
            Gifting Requests &amp; Activity
          </h1>
          <p className="text-xs sm:text-sm text-slate-muted mt-0.5">
            Review incoming gift requests and choose exactly which delivery details to approve for
            each gifter.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface-paper border border-parchment hover:border-caramel text-ink cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-spruce" aria-hidden="true" />
            <span>Mark all read ({unreadCount})</span>
          </button>
        )}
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
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-spruce-light border border-spruce/35 text-xs font-semibold text-spruce flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {loading ? (
        <div className="paper-tag rounded-3xl p-12 text-center text-slate-muted text-xs border border-parchment md-elevation-1">
          Loading requests…
        </div>
      ) : notifications.length === 0 ? (
        <div className="paper-tag rounded-3xl p-12 text-center space-y-3 border border-parchment md-elevation-1">
          <div className="w-12 h-12 rounded-2xl bg-parchment-light border border-parchment flex items-center justify-center mx-auto text-caramel">
            <Bell className="w-6 h-6 stroke-1" aria-hidden="true" />
          </div>
          <h2 className="text-base font-serif font-bold text-ink">No gift activity yet</h2>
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

            const isSentEvent = n.notification_type === 'gift_sent' || res?.status === 'sent_by_gifter'

            return (
              <div
                key={n.id}
                className={`paper-tag rounded-2xl p-4 sm:p-5 transition-colors border border-parchment md-elevation-1 ${
                  isUnread ? 'ring-1 ring-[#FAC846]/60 bg-parchment-light/30' : ''
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 rounded-xl overflow-hidden relative border border-parchment bg-parchment-light shrink-0">
                    {surpriseMode ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[#FFF8DF] dark:bg-[#2B2718] text-ink p-1 text-center">
                        <Gift className="w-5 h-5 stroke-[1.8] text-ribbon" aria-hidden="true" />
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
                          {isSentEvent
                            ? `${gifterLabel} reported sending this gift`
                            : `${gifterLabel} requested to send this gift`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => handleMarkNotificationRead(n.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-spruce hover:underline cursor-pointer"
                          >
                            <Check className="w-3 h-3" aria-hidden="true" />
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
                          <EyeOff className="w-3.5 h-3.5 text-caramel shrink-0" aria-hidden="true" />
                          <span>A gift on your wishlist (title hidden by Surprise Mode)</span>
                        </span>
                      ) : (
                        <>
                          <span>Item: &ldquo;{item?.title || 'Untitled item'}&rdquo;</span>
                          {itemPrice && (
                            <span className="font-mono font-semibold text-ink tabular-nums">
                              ({itemPrice})
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {res?.sent_note && (
                      <p className="mt-1.5 text-xs text-ink bg-parchment-light/70 px-3 py-1.5 rounded-lg border border-parchment">
                        Note from gifter: &ldquo;{res.sent_note}&rdquo;
                      </p>
                    )}

                    {res?.status === 'active' && (
                      <div className="mt-3.5 pt-3 border-t border-parchment flex flex-wrap items-center justify-between gap-3">
                        {!res.shared_address_id ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              onClick={() => {
                                setSharedFields(DEFAULT_SHARED_FIELDS)
                                setDurationDays(14)
                                setShareModalNotif(n)
                              }}
                              disabled={isBusy}
                              type="button"
                              className="posh-button-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer shadow-xs min-h-[40px]"
                            >
                              <MapPin
                                className="w-3.5 h-3.5 text-[#FAC846] dark:text-[#142530]"
                                aria-hidden="true"
                              />
                              <span>Approve and share</span>
                            </button>
                            <button
                              onClick={() => handleDeclineRequest(n)}
                              disabled={isBusy}
                              type="button"
                              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-muted hover:text-ribbon hover:bg-ribbon-light border border-parchment transition-colors cursor-pointer min-h-[40px] inline-flex items-center gap-1.5"
                            >
                              {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                              <span>Decline request</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                            <div className="flex items-center gap-2">
                              <span className="text-spruce text-xs font-semibold inline-flex items-center gap-1.5 bg-spruce-light px-3 py-1.5 rounded-full border border-spruce/30">
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Address approved</span>
                              </span>
                              <button
                                onClick={() => handleRevokeDisclosure(res.id)}
                                disabled={isBusy}
                                type="button"
                                className="text-[11px] font-semibold text-slate-muted hover:text-ribbon underline cursor-pointer py-1"
                              >
                                {isBusy ? 'Revoking…' : 'Revoke access'}
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                onClick={() => handleLifecycleAction(n, 'complete', 'completed')}
                                disabled={isBusy}
                                type="button"
                                className="px-3 py-2 rounded-xl text-xs font-semibold bg-surface-paper border border-parchment text-ink hover:bg-parchment-light transition-colors cursor-pointer min-h-[36px]"
                              >
                                Confirm Received
                              </button>

                              {confirmCancelId === res.id ? (
                                <div className="flex items-center gap-1 bg-ribbon-light p-1 rounded-xl border border-ribbon/35">
                                  <span className="text-[11px] text-ribbon font-semibold px-1.5">
                                    Cancel?
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleLifecycleAction(n, 'cancel', 'cancelled')}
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

                    {res?.status === 'sent_by_gifter' && (
                      <div className="mt-3.5 pt-3 border-t border-parchment flex flex-wrap items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-spruce bg-spruce-light px-3 py-1.5 rounded-full border border-spruce/30">
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Gifter reported sent · Address sealed</span>
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleLifecycleAction(n, 'complete', 'completed')}
                            disabled={isBusy}
                            type="button"
                            className="posh-button-primary px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer min-h-[36px]"
                          >
                            Confirm Received
                          </button>
                          <button
                            onClick={() => handleLifecycleAction(n, 'cancel', 'cancelled')}
                            disabled={isBusy}
                            type="button"
                            className="px-3 py-2 rounded-xl text-xs font-medium text-slate-muted hover:text-ribbon border border-parchment cursor-pointer min-h-[36px]"
                          >
                            Cancel
                          </button>
                        </div>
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

          {notifications.length < totalCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-5 py-2.5 rounded-xl border border-parchment bg-surface-paper hover:bg-parchment-light text-xs font-semibold text-ink cursor-pointer inline-flex items-center gap-2"
              >
                {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>
                  {loadingMore
                    ? 'Loading older activity…'
                    : `Load older activity (${notifications.length} of ${totalCount})`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Granular Per-Field Disclosure Approval Modal */}
      {shareModalNotif && (
        <div
          className="fixed inset-0 bg-[#101D25]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overscroll-contain"
          onClick={() => !approvingModal && setShareModalNotif(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="approve-address-heading"
            onClick={(e) => e.stopPropagation()}
            className="paper-tag rounded-3xl p-6 sm:p-7 max-w-lg w-full max-h-[90vh] overflow-y-auto md-elevation-4 space-y-4 border border-parchment transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="approve-address-heading" className="text-lg font-serif font-bold text-ink">
                  Approve and Share Selected Details
                </h2>
                <p className="text-xs text-slate-muted mt-1 leading-relaxed">
                  Choose a destination, toggle which fields to include, and set how long this ticket
                  can retrieve the snapshot.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareModalNotif(null)}
                disabled={approvingModal}
                aria-label="Close modal"
                className="p-1.5 rounded-xl text-slate-muted hover:text-ink hover:bg-parchment-light cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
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
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="approve-addr-select" className="text-[11px] font-semibold text-slate-muted block">
                    Select destination:
                  </label>
                  <select
                    id="approve-addr-select"
                    value={selectedAddressId}
                    onChange={(e) => setSelectedAddressId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel cursor-pointer min-h-[44px]"
                  >
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label || 'Home'} — {a.full_address.slice(0, 42)}…
                      </option>
                    ))}
                  </select>
                </div>

                {/* Per-field toggles */}
                <div className="space-y-2">
                  <span className="text-[11px] font-semibold text-slate-muted block">
                    Fields included in snapshot:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-2 p-2.5 rounded-xl border border-parchment bg-parchment-light/40 opacity-80">
                      <input type="checkbox" checked disabled className="accent-[#233C4B]" />
                      <span className="font-medium text-ink">Street &amp; city (required)</span>
                    </label>
                    <label className="flex items-center gap-2 p-2.5 rounded-xl border border-parchment bg-surface-paper cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sharedFields.recipient_name}
                        onChange={(e) =>
                          setSharedFields((f) => ({ ...f, recipient_name: e.target.checked }))
                        }
                        className="accent-[#233C4B]"
                      />
                      <span className="font-medium text-ink">Recipient name</span>
                    </label>
                    <label className="flex items-center gap-2 p-2.5 rounded-xl border border-parchment bg-surface-paper cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sharedFields.phone}
                        onChange={(e) =>
                          setSharedFields((f) => ({ ...f, phone: e.target.checked }))
                        }
                        className="accent-[#233C4B]"
                      />
                      <span className="font-medium text-ink">Delivery phone</span>
                    </label>
                    <label className="flex items-center gap-2 p-2.5 rounded-xl border border-parchment bg-surface-paper cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sharedFields.delivery_notes}
                        onChange={(e) =>
                          setSharedFields((f) => ({ ...f, delivery_notes: e.target.checked }))
                        }
                        className="accent-[#233C4B]"
                      />
                      <span className="font-medium text-ink">Delivery notes</span>
                    </label>
                  </div>
                </div>

                {/* Access window */}
                <div className="space-y-1.5">
                  <label htmlFor="approve-duration-select" className="text-[11px] font-semibold text-slate-muted block">
                    Access window (3–30 days):
                  </label>
                  <select
                    id="approve-duration-select"
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value))}
                    className="w-full px-3.5 py-2 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[40px]"
                  >
                    <option value={3}>3 days</option>
                    <option value={7}>7 days</option>
                    <option value={14}>14 days (Recommended)</option>
                    <option value={30}>30 days (International shipping)</option>
                  </select>
                </div>

                {/* Live preview of exact snapshot */}
                {previewAddressText && (
                  <div className="p-3.5 rounded-2xl bg-parchment-light/60 border border-parchment space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-muted block">
                      Exact Gifter Preview
                    </span>
                    <pre className="text-xs text-ink font-sans whitespace-pre-wrap leading-relaxed">
                      {previewAddressText}
                    </pre>
                  </div>
                )}

                <div className="p-3 rounded-xl bg-surface-paper border border-parchment text-[11px] text-slate-muted flex items-start gap-2 leading-relaxed">
                  <ShieldAlert className="w-4 h-4 text-caramel shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Revoking access blocks future retrieval from Wishlink immediately, but cannot
                    erase details a gifter has already copied or saved.
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-parchment">
              <button
                onClick={() => setShareModalNotif(null)}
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
                {approvingModal && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>{approvingModal ? 'Approving…' : 'Approve and share'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
