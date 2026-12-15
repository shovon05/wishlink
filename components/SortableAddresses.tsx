'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import {
  GripVertical,
  Trash2,
  MapPin,
  Plus,
  Loader2,
  Star,
  ShieldCheck,
  Lock,
  Globe2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { compileFormattedAddress } from '@/lib/privacy'

export interface AddressItem {
  id: string
  user_id: string
  label: string | null
  full_address: string
  recipient_name?: string | null
  street_line_1?: string | null
  street_line_2?: string | null
  city?: string | null
  region?: string | null
  postal_code?: string | null
  country?: string | null
  phone?: string | null
  delivery_notes?: string | null
  is_default: boolean
  priority: number
}

const LABELS = ['Primary Residence', 'Office / Studio', 'Family Home', 'PO Box', 'Other']

function normalizeAddressList(list?: AddressItem[]): AddressItem[] {
  return (list || []).map((addr) => ({
    ...addr,
    priority: typeof addr.priority === 'number' ? addr.priority : 0,
  }))
}

export default function SortableAddresses({
  addresses: propAddresses,
  initialAddresses,
}: {
  addresses?: AddressItem[]
  initialAddresses?: AddressItem[]
  userId?: string
}) {
  const sourceAddresses = initialAddresses ?? propAddresses
  const [addresses, setAddresses] = useState<AddressItem[]>(() =>
    normalizeAddressList(sourceAddresses)
  )
  const [prevSourceAddresses, setPrevSourceAddresses] = useState(sourceAddresses)

  if (prevSourceAddresses !== sourceAddresses) {
    setPrevSourceAddresses(sourceAddresses)
    setAddresses(normalizeAddressList(sourceAddresses))
  }

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<unknown | null>(null)
  const [successMsg, setSuccessMsg] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const [label, setLabel] = useState(LABELS[0])
  const [recipientName, setRecipientName] = useState('')
  const [street1, setStreet1] = useState('')
  const [street2, setStreet2] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [country, setCountry] = useState('United States')
  const [phone, setPhone] = useState('')
  const [deliveryNotes, setDeliveryNotes] = useState('')

  const supabase = createClient()
  const router = useRouter()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(''), 3200)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    setError(null)
    const oldIndex = addresses.findIndex((a) => a.id === active.id)
    const newIndex = addresses.findIndex((a) => a.id === over.id)

    if (oldIndex !== -1 && newIndex !== -1) {
      const previousAddresses = [...addresses]
      const newAddresses = arrayMove(addresses, oldIndex, newIndex).map((addr, idx) => ({
        ...addr,
        priority: idx,
      }))
      setAddresses(newAddresses)

      try {
        const { error: rpcError } = await supabase.rpc('reorder_addresses', {
          p_address_ids: newAddresses.map((a) => a.id),
        })

        if (rpcError) throw rpcError
        router.refresh()
      } catch (err) {
        setAddresses(previousAddresses)
        setError(err)
      }
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!street1.trim() || !city.trim() || !country.trim()) {
      setError('Please fill in at least the street address, city, and country.')
      return
    }

    const compiledAddress = compileFormattedAddress({
      recipient_name: recipientName,
      street_line_1: street1,
      street_line_2: street2,
      city,
      region,
      postal_code: postalCode,
      country,
      phone,
      delivery_notes: deliveryNotes,
    })

    setLoading(true)
    setError(null)

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Authentication required.')

      const isFirst = addresses.length === 0

      const { data, error: insertError } = await supabase
        .from('addresses')
        .insert({
          user_id: user.id,
          label,
          full_address: compiledAddress,
          recipient_name: recipientName.trim() || null,
          street_line_1: street1.trim(),
          street_line_2: street2.trim() || null,
          city: city.trim(),
          region: region.trim() || null,
          postal_code: postalCode.trim() || null,
          country: country.trim(),
          phone: phone.trim() || null,
          delivery_notes: deliveryNotes.trim() || null,
          is_default: isFirst,
          priority: addresses.length,
        })
        .select()
        .single()

      if (insertError) throw insertError

      if (data) {
        setAddresses((prev) => [...prev, data as AddressItem])
        setRecipientName('')
        setStreet1('')
        setStreet2('')
        setCity('')
        setRegion('')
        setPostalCode('')
        setPhone('')
        setDeliveryNotes('')
        flashSuccess('Delivery destination saved securely.')
        router.refresh()
      }
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    setError(null)
    const prev = [...addresses]
    const remaining = addresses.filter((a) => a.id !== id)
    setAddresses(remaining)
    setConfirmDeleteId(null)

    try {
      const { error: delError } = await supabase.from('addresses').delete().eq('id', id)
      if (delError) throw delError

      flashSuccess('Destination removed.')
      router.refresh()
    } catch (err) {
      setAddresses(prev)
      setError(err)
    }
  }

  const handleSetDefault = async (id: string) => {
    setError(null)
    const prev = [...addresses]
    setAddresses((current) => current.map((a) => ({ ...a, is_default: a.id === id })))

    try {
      const { error: rpcError } = await supabase.rpc('set_default_address', {
        p_address_id: id,
      })

      if (rpcError) throw rpcError

      flashSuccess('Primary default destination updated.')
      router.refresh()
    } catch (err) {
      setAddresses(prev)
      setError(err)
    }
  }

  const isMfaError =
    Boolean(error) &&
    typeof error === 'object' &&
    error !== null &&
    (String((error as { code?: unknown }).code || '') === '42501' ||
      String((error as { message?: unknown }).message || '').toLowerCase().includes('aal2') ||
      String((error as { message?: unknown }).message || '').toLowerCase().includes('mfa'))

  return (
    <div className="space-y-6 transition-colors">
      {/* Strict Consent Guarantee Notice */}
      <div className="paper-tag rounded-3xl p-5 sm:p-6 border border-parchment bg-surface-paper space-y-3 md-elevation-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-spruce" aria-hidden="true" />
              <h2 className="font-serif font-bold text-sm text-ink">Strict Consent Protocol</h2>
            </div>
            <p className="text-xs text-slate-muted leading-relaxed">
              Your addresses are never disclosed automatically or displayed on your public wishlist.
              When approving a request, you choose which fields (name, phone, delivery notes) to
              snapshot for that single gift.
            </p>
          </div>

          <div className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-spruce-light text-spruce border border-spruce/30 shrink-0">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Per-Request Approval</span>
          </div>
        </div>
      </div>

      {/* Add New Address Card */}
      <form
        onSubmit={handleAdd}
        className="paper-tag rounded-3xl p-6 sm:p-7 space-y-5 border border-parchment bg-surface-paper md-elevation-1"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-serif font-bold text-ink">Add Delivery Address</h2>
            <p className="text-xs text-slate-muted">
              International destinations supported. Disclosed strictly upon your per-gift approval.
            </p>
          </div>
          <Globe2 className="w-4 h-4 text-caramel/80" aria-hidden="true" />
        </div>

        {Boolean(error) && (
          <div className="space-y-2">
            <MaterialErrorBanner
              error={error}
              onDismiss={() => setError(null)}
              fallbackMessage="Failed to update database delivery addresses."
            />
            {isMfaError && (
              <div className="px-4 py-2.5 rounded-xl bg-[#FFF8DF] dark:bg-[#2B2718] border border-[#FAC846]/60 text-xs flex items-center justify-between gap-3">
                <span className="text-ink font-medium">
                  Two-factor verification (AAL2) may be required for address changes.
                </span>
                <Link
                  href="/mfa-challenge?next=/dashboard/addresses"
                  className="font-bold text-ribbon underline shrink-0"
                >
                  Verify 2FA session
                </Link>
              </div>
            )}
          </div>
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="addr-label" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Address Label
            </label>
            <select
              id="addr-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
            >
              {LABELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="addr-recipient" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Recipient Name (Optional)
            </label>
            <input
              id="addr-recipient"
              type="text"
              autoComplete="name"
              maxLength={100}
              placeholder="e.g. Jordan Patel…"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="addr-street1" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Street Address Line 1 *
            </label>
            <input
              id="addr-street1"
              type="text"
              required
              autoComplete="address-line1"
              maxLength={150}
              placeholder="e.g. 742 Evergreen Terrace or House 12, Road 5…"
              value={street1}
              onChange={(e) => setStreet1(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="addr-street2" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Apartment, Suite, Unit, Building (Optional)
            </label>
            <input
              id="addr-street2"
              type="text"
              autoComplete="address-line2"
              maxLength={100}
              placeholder="e.g. Apt 4B or Block C…"
              value={street2}
              onChange={(e) => setStreet2(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="addr-city" className="text-[11px] font-semibold text-slate-muted block mb-1">
                City / Locality *
              </label>
              <input
                id="addr-city"
                type="text"
                required
                autoComplete="address-level2"
                maxLength={80}
                placeholder="e.g. Springfield or Dhaka…"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="addr-region" className="text-[11px] font-semibold text-slate-muted block mb-1">
                State / Province / Region
              </label>
              <input
                id="addr-region"
                type="text"
                autoComplete="address-level1"
                maxLength={80}
                placeholder="e.g. OR or Dhaka Division…"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="addr-postal" className="text-[11px] font-semibold text-slate-muted block mb-1">
                Postal / ZIP Code
              </label>
              <input
                id="addr-postal"
                type="text"
                autoComplete="postal-code"
                maxLength={20}
                placeholder="e.g. 97477 or 1212…"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="addr-country" className="text-[11px] font-semibold text-slate-muted block mb-1">
                Country *
              </label>
              <input
                id="addr-country"
                type="text"
                required
                autoComplete="country-name"
                maxLength={80}
                placeholder="e.g. United States, Bangladesh, Germany…"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="addr-phone" className="text-[11px] font-semibold text-slate-muted block mb-1">
                Phone Number (Courier only, optional)
              </label>
              <input
                id="addr-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={30}
                placeholder="e.g. +1 555-0199 or +880 1711-000000…"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="addr-notes" className="text-[11px] font-semibold text-slate-muted block mb-1">
              Delivery Instructions (Optional, toggleable per request)
            </label>
            <input
              id="addr-notes"
              type="text"
              maxLength={300}
              placeholder="e.g. Leave with building concierge or call upon arrival…"
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[44px]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={loading || !street1.trim() || !city.trim() || !country.trim()}
            className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[44px] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{loading ? 'Saving…' : 'Save Delivery Destination'}</span>
          </button>
        </div>
      </form>

      {/* Saved Addresses List */}
      <div className="space-y-3">
        <h3 className="text-sm font-serif font-bold text-ink px-1">
          Saved Destinations ({addresses.length})
        </h3>

        {addresses.length === 0 ? (
          <div className="p-8 text-center rounded-3xl paper-tag border border-parchment bg-surface-paper space-y-2">
            <MapPin className="w-8 h-8 text-caramel/45 mx-auto stroke-1" aria-hidden="true" />
            <p className="text-xs text-slate-muted">
              No addresses saved yet. Add a destination above so you can select it when approving
              gift requests.
            </p>
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={addresses.map((a) => a.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <SortableAddressRow
                    key={addr.id}
                    address={addr}
                    confirmDeleteId={confirmDeleteId}
                    setConfirmDeleteId={setConfirmDeleteId}
                    onDelete={handleDelete}
                    onSetDefault={handleSetDefault}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  )
}

function SortableAddressRow({
  address,
  confirmDeleteId,
  setConfirmDeleteId,
  onDelete,
  onSetDefault,
}: {
  address: AddressItem
  confirmDeleteId: string | null
  setConfirmDeleteId: (id: string | null) => void
  onDelete: (id: string) => void
  onSetDefault: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: address.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : 1,
    opacity: isDragging ? 0.7 : 1,
  }

  const isConfirming = confirmDeleteId === address.id

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="p-4 rounded-2xl paper-tag border border-parchment bg-surface-paper flex flex-col sm:flex-row sm:items-center justify-between gap-3 group hover:border-[#5F9B8C] transition-colors shadow-2xs"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder destination"
          className="cursor-grab active:cursor-grabbing p-1.5 text-slate-muted hover:text-ink rounded-lg hover:bg-parchment-light transition-colors mt-0.5 sm:mt-0"
          title="Drag to reorder preference"
        >
          <GripVertical className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-ink font-serif">
              {address.label || 'Destination'}
            </span>
            {address.is_default && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-sun border border-[#E5AE24]/40">
                Primary Default
              </span>
            )}
          </div>
          <p className="text-xs text-slate-muted whitespace-pre-line font-sans">
            {address.full_address}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
        {!address.is_default && (
          <button
            type="button"
            onClick={() => onSetDefault(address.id)}
            className="p-2 text-slate-muted hover:text-ink hover:bg-parchment-light rounded-xl transition-colors cursor-pointer text-xs flex items-center gap-1"
            title="Make primary default"
            aria-label="Make primary default"
          >
            <Star className="w-4 h-4 stroke-[1.8] text-[#FAC846]" aria-hidden="true" />
            <span className="text-[11px] sm:hidden font-medium">Make Default</span>
          </button>
        )}

        {isConfirming ? (
          <div className="flex items-center gap-1.5 bg-ribbon-light p-1 rounded-xl border border-ribbon/35">
            <AlertTriangle className="w-3.5 h-3.5 text-ribbon" aria-hidden="true" />
            <span className="text-[11px] text-ribbon font-semibold">Delete?</span>
            <button
              type="button"
              onClick={() => onDelete(address.id)}
              className="px-2 py-1 rounded-lg bg-[#FF7D2D] text-[#142530] text-[10px] font-bold hover:bg-[#FF8F4A] cursor-pointer"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="px-2 py-1 rounded-lg bg-surface-paper text-ink text-[10px] font-semibold border border-parchment cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteId(address.id)}
            className="p-2 text-slate-muted hover:text-ribbon hover:bg-ribbon-light rounded-xl transition-colors cursor-pointer"
            title="Delete destination"
            aria-label="Delete destination"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
