'use client'

import { useState } from 'react'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { GripVertical, Trash2, MapPin, Plus, Loader2, Star, ShieldCheck, Lock } from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'

export interface AddressItem {
  id: string
  user_id: string
  label: string | null
  full_address: string
  is_default: boolean
  sort_order: number
}

const LABELS = ['Primary Residence', 'Office / Studio', 'Family Home', 'PO Box', 'Other']

export default function SortableAddresses({
  addresses: propAddresses,
  initialAddresses,
}: {
  addresses?: AddressItem[]
  initialAddresses?: AddressItem[]
  userId?: string
}) {
  const initial = initialAddresses || propAddresses || []
  const [addresses, setAddresses] = useState<AddressItem[]>(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<unknown | null>(null)

  const [label, setLabel] = useState(LABELS[0])
  const [fullAddress, setFullAddress] = useState('')

  const supabase = createClient()
  const router = useRouter()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    setError(null)
    const oldIndex = addresses.findIndex(a => a.id === active.id)
    const newIndex = addresses.findIndex(a => a.id === over.id)

    if (oldIndex !== -1 && newIndex !== -1) {
      const newAddresses = arrayMove(addresses, oldIndex, newIndex)
      setAddresses(newAddresses)

      try {
        const updates = newAddresses.map((addr, index) =>
          supabase.from('addresses').update({ sort_order: index }).eq('id', addr.id)
        )
        await Promise.all(updates)
        router.refresh()
      } catch (err) {
        setError(err)
      }
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullAddress.trim()) return

    setLoading(true)
    setError(null)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Not authenticated')

      const isFirst = addresses.length === 0

      const { data, error: insertError } = await supabase
        .from('addresses')
        .insert({
          user_id: user.id,
          label,
          full_address: fullAddress.trim(),
          is_default: isFirst,
          sort_order: addresses.length,
        })
        .select()
        .single()

      if (insertError) throw insertError

      if (data) {
        setAddresses(prev => [...prev, data])
        setFullAddress('')
        router.refresh()
      }
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this saved delivery address?')) return
    setError(null)

    const prev = addresses
    setAddresses(addresses.filter(a => a.id !== id))

    try {
      const { error: delError } = await supabase.from('addresses').delete().eq('id', id)
      if (delError) throw delError
      router.refresh()
    } catch (err) {
      setAddresses(prev)
      setError(err)
    }
  }

  const handleSetDefault = async (id: string) => {
    setError(null)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id)
      await supabase.from('addresses').update({ is_default: true }).eq('id', id)

      setAddresses(prev => prev.map(a => ({ ...a, is_default: a.id === id })))
      router.refresh()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <div className="space-y-6 transition-colors">
      {/* Explicit Consent Privacy Guarantee Notice */}
      <div className="paper-tag rounded-3xl p-5 sm:p-6 border border-parchment dark:border-stone-800 bg-white dark:bg-stone-900 space-y-3 md-elevation-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-spruce dark:text-[#8BBB93]" />
              <h3 className="font-serif font-bold text-sm text-ink dark:text-stone-100">Strict Consent Guarantee</h3>
            </div>
            <p className="text-xs text-slate-muted dark:text-stone-400 leading-relaxed">
              Your addresses are never disclosed automatically or displayed on your public wishlist.
              Each gifter must reserve an item, and you explicitly choose which destination to approve for every individual gift.
            </p>
          </div>

          <div className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-spruce-light dark:bg-[#14261E] text-spruce dark:text-[#8BBB93] border border-spruce/30 shrink-0">
            <Lock className="w-3.5 h-3.5" />
            <span>Per-Request Approval</span>
          </div>
        </div>
      </div>

      {/* Add New Address Card */}
      <form onSubmit={handleAdd} className="paper-tag rounded-3xl p-6 sm:p-7 space-y-4 border border-parchment dark:border-stone-800 bg-white dark:bg-stone-900 md-elevation-1">
        <div>
          <h3 className="text-base font-serif font-bold text-ink dark:text-stone-100">
            Add Delivery Address
          </h3>
          <p className="text-xs text-slate-muted dark:text-stone-400">
            Enter your destination. Disclosed only when you approve a gift request.
          </p>
        </div>

        {Boolean(error) && (
          <MaterialErrorBanner
            error={error}
            onDismiss={() => setError(null)}
            fallbackMessage="Failed to update database delivery addresses."
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-1">
            <label className="text-[11px] font-semibold text-slate-muted dark:text-stone-400 block mb-1">
              Label
            </label>
            <select
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-parchment dark:border-stone-800 rounded-xl text-xs bg-white dark:bg-stone-900 text-ink dark:text-stone-100 focus:outline-none focus:border-caramel focus:ring-1 focus:ring-caramel cursor-pointer min-h-[44px]"
            >
              {LABELS.map(l => (
                <option key={l} value={l} className="dark:bg-stone-900 dark:text-stone-100">{l}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-slate-muted dark:text-stone-400 block mb-1">
              Street, Apt/Suite, City, State, ZIP, Country *
            </label>
            <input
              type="text"
              required
              maxLength={500}
              placeholder="e.g. 120 Banani 11, Dhaka 1213"
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-parchment dark:border-stone-800 rounded-xl text-xs bg-white dark:bg-stone-900 text-ink dark:text-stone-100 focus:outline-none focus:border-caramel focus:ring-1 focus:ring-caramel min-h-[44px]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={loading || !fullAddress.trim()}
            className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[44px]"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>Save Address</span>
          </button>
        </div>
      </form>

      {/* Saved Addresses List */}
      <div className="space-y-3">
        <h3 className="text-sm font-serif font-bold text-ink dark:text-stone-100 px-1">
          Saved Destinations ({addresses.length})
        </h3>

        {addresses.length === 0 ? (
          <div className="p-8 text-center rounded-3xl paper-tag border border-parchment dark:border-stone-800 bg-white dark:bg-stone-900 space-y-2">
            <MapPin className="w-8 h-8 text-caramel/40 mx-auto stroke-1" />
            <p className="text-xs text-slate-muted dark:text-stone-400">
              No addresses saved yet. Add a destination above so you can select it when approving gift requests.
            </p>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={addresses.map(a => a.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <SortableAddressRow
                    key={addr.id}
                    address={addr}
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
  onDelete,
  onSetDefault,
}: {
  address: AddressItem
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

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="p-4 rounded-2xl paper-tag border border-parchment dark:border-stone-800 bg-white dark:bg-stone-900 flex items-center justify-between gap-3 group hover:border-caramel/40 transition-colors shadow-2xs"
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing p-1.5 text-slate-muted/50 hover:text-ink dark:text-stone-500 dark:hover:text-stone-200 rounded-lg hover:bg-parchment-light dark:hover:bg-stone-800 transition-colors"
          title="Drag to reorder preference"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-ink dark:text-stone-100 font-serif">
              {address.label || 'Destination'}
            </span>
            {address.is_default && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-caramel/15 text-caramel border border-caramel/30">
                Default
              </span>
            )}
          </div>
          <p className="text-xs text-slate-muted dark:text-stone-400 truncate font-sans">
            {address.full_address}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {!address.is_default && (
          <button
            type="button"
            onClick={() => onSetDefault(address.id)}
            className="p-1.5 text-slate-muted hover:text-caramel hover:bg-parchment-light dark:hover:bg-stone-800 rounded-xl transition-colors cursor-pointer text-xs"
            title="Make primary default"
          >
            <Star className="w-4 h-4 stroke-[1.8]" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(address.id)}
          className="p-1.5 text-slate-muted hover:text-ribbon hover:bg-ribbon-light dark:hover:bg-rose-950/30 rounded-xl transition-colors cursor-pointer"
          title="Delete destination"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
