'use client'

import { useState, useMemo, useEffect, useSyncExternalStore } from 'react'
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
import Image from 'next/image'
import {
  GripVertical,
  Trash2,
  ExternalLink,
  PackageOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
  Layers,
  Pencil,
  X,
  Loader2,
  Check,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { getCategoryTheme } from '@/lib/category-theme'
import { formatCurrencyAmount, parsePriceString } from '@/lib/currency'
import { CATEGORY_GROUPS, CURRENCIES } from '@/components/AddWishlistItemForm'

export interface WishlistItem {
  id: string
  user_id: string
  product_url: string
  title: string | null
  image_url: string | null
  price: string | null
  price_amount?: number | null
  price_currency?: string | null
  category: string | null
  sort_order: number
  status: 'available' | 'reserved' | 'gifted'
  created_at?: string
}

const HIDE_GIFTED_KEY = 'wishlink_hide_gifted_pref'
const HIDE_GIFTED_EVENT = 'wishlink:hide-gifted-change'

function subscribeHideGifted(callback: () => void) {
  if (typeof window === 'undefined') return () => {}
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === HIDE_GIFTED_KEY) callback()
  }
  window.addEventListener('storage', onStorage)
  window.addEventListener(HIDE_GIFTED_EVENT, callback)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(HIDE_GIFTED_EVENT, callback)
  }
}

function getHideGiftedSnapshot(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(HIDE_GIFTED_KEY) === 'true'
  } catch {
    return false
  }
}

function getHideGiftedServerSnapshot(): boolean {
  return false
}

function normalizeAndValidateHttpUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(withScheme)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

export default function SortableWishlist({
  items: initialItems,
  surpriseMode = false,
}: {
  items: WishlistItem[]
  surpriseMode?: boolean
}) {
  const [items, setItems] = useState<WishlistItem[]>(initialItems)
  const [prevInitialItems, setPrevInitialItems] = useState(initialItems)

  if (prevInitialItems !== initialItems) {
    setPrevInitialItems(initialItems)
    setItems(initialItems)
  }

  const [filterMode, setFilterMode] = useState<'all' | 'available' | 'gifted'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [dbError, setDbError] = useState<unknown | null>(null)
  const [statusNotice, setStatusNotice] = useState('')

  // SSR-safe localStorage sync prevents hydration mismatches
  const hideGifted = useSyncExternalStore(
    subscribeHideGifted,
    getHideGiftedSnapshot,
    getHideGiftedServerSnapshot
  )

  const [hiddenItemIds, setHiddenItemIds] = useState<string[]>([])

  // Edit modal state
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editPrice, setEditPrice] = useState('')
  const [editCurrency, setEditCurrency] = useState('USD')
  const [editCategory, setEditCategory] = useState('All Gifts')
  const [editProductUrl, setEditProductUrl] = useState('')
  const [editImageUrl, setEditImageUrl] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  useEffect(() => {
    if (!editingItem) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingItem(null)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [editingItem])

  const openEditModal = (item: WishlistItem) => {
    setDbError(null)
    setEditingItem(item)
    setEditTitle(item.title || '')
    setEditPrice(
      item.price_amount != null && item.price_amount > 0
        ? String(item.price_amount)
        : item.price || ''
    )
    setEditCurrency(item.price_currency || 'USD')
    setEditCategory(item.category || 'All Gifts')
    setEditProductUrl(item.product_url === 'https://wishlink.me' ? '' : item.product_url || '')
    setEditImageUrl(item.image_url || '')
  }

  const toggleHideGifted = () => {
    const nextVal = !hideGifted
    try {
      localStorage.setItem(HIDE_GIFTED_KEY, String(nextVal))
      window.dispatchEvent(new Event(HIDE_GIFTED_EVENT))
    } catch {
      // Ignore storage errors
    }
  }

  const toggleHideSpecificItem = (itemId: string) => {
    setHiddenItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    )
  }

  const handleUnhideAll = () => {
    setHiddenItemIds([])
  }

  const supabase = createClient()
  const router = useRouter()

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    setDbError(null)

    const oldIndex = items.findIndex((item) => item.id === active.id)
    const newIndex = items.findIndex((item) => item.id === over.id)

    if (oldIndex !== -1 && newIndex !== -1) {
      const newItems = arrayMove(items, oldIndex, newIndex)
      setItems(newItems)

      try {
        const { error: rpcError } = await supabase.rpc('reorder_wishlist_items', {
          p_item_ids: newItems.map((i) => i.id),
        })

        if (rpcError) {
          const updates = newItems.map((item, index) =>
            supabase.from('wishlist_items').update({ sort_order: index }).eq('id', item.id)
          )
          const results = await Promise.all(updates)
          const failedResult = results.find((r) => r.error)
          if (failedResult?.error) {
            setDbError(failedResult.error)
            return
          }
        }

        router.refresh()
      } catch (err) {
        setDbError(err)
      }
    }
  }

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const handleDeleteItem = async (itemId: string) => {
    setDbError(null)
    setConfirmDeleteId(null)
    const previousItems = items
    setItems((prev) => prev.filter((i) => i.id !== itemId))
    setHiddenItemIds((prev) => prev.filter((id) => id !== itemId))
    try {
      const { error: delError } = await supabase.from('wishlist_items').delete().eq('id', itemId)
      if (delError) {
        const serverRes = await fetch(`/api/wishlist/item?id=${encodeURIComponent(itemId)}`, {
          method: 'DELETE',
        }).catch(() => null)
        if (serverRes && serverRes.ok) {
          router.refresh()
          return
        }
        setItems(previousItems)
        setDbError(delError)
        return
      }
      router.refresh()
    } catch (err) {
      setItems(previousItems)
      setDbError(err)
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return
    const cleanTitle = editTitle.trim()
    if (!cleanTitle) {
      setDbError('Product title cannot be empty.')
      return
    }

    const validatedProductUrl = normalizeAndValidateHttpUrl(editProductUrl)
    if (validatedProductUrl === null) {
      setDbError('Please enter a valid http:// or https:// store link.')
      return
    }
    const resolvedUrl = validatedProductUrl || 'https://wishlink.me'

    const validatedImageUrl = normalizeAndValidateHttpUrl(editImageUrl)
    if (validatedImageUrl === null) {
      setDbError('Please enter a valid http:// or https:// image URL.')
      return
    }
    const resolvedImage = validatedImageUrl || null

    const parsedPrice = parsePriceString(editPrice)
    const priceAmount =
      parsedPrice.amount !== null && parsedPrice.amount > 0 ? parsedPrice.amount : null
    const cleanPriceText = editPrice.trim() || null

    setSavingEdit(true)
    setDbError(null)

    try {
      const updates = {
        title: cleanTitle,
        product_url: resolvedUrl,
        image_url: resolvedImage,
        price: cleanPriceText,
        price_amount: priceAmount,
        price_currency: editCurrency || 'USD',
        category: editCategory || 'All Gifts',
      }

      const { error: updateErr } = await supabase
        .from('wishlist_items')
        .update(updates)
        .eq('id', editingItem.id)

      if (updateErr) {
        const serverRes = await fetch('/api/wishlist/item', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingItem.id, ...updates }),
        })
        if (!serverRes.ok) {
          const payload = await serverRes.json().catch(() => ({}))
          throw new Error(payload.error || updateErr.message || 'Unable to update item.')
        }
      }

      setItems((prev) =>
        prev.map((i) => (i.id === editingItem.id ? { ...i, ...updates } : i))
      )
      setEditingItem(null)
      setStatusNotice(`Updated "${cleanTitle}".`)
      setTimeout(() => setStatusNotice(''), 3000)
      router.refresh()
    } catch (err) {
      setDbError(err)
    } finally {
      setSavingEdit(false)
    }
  }

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>()
    items.forEach((i) => {
      if (i.category && i.category.trim() && i.category !== 'All Gifts') {
        set.add(i.category.trim())
      }
    })
    return Array.from(set)
  }, [items])

  const giftedCount = items.filter((i) => i.status === 'gifted').length
  const reservedCount = items.filter((i) => i.status === 'reserved').length
  const rawAvailableCount = items.filter((i) => i.status === 'available').length
  // When Surprise Mode is enabled, treat ungifted reserved items as available in counts and filters so surprises aren't spoiled
  const displayedAvailableCount = surpriseMode ? rawAvailableCount + reservedCount : rawAvailableCount
  const displayedGiftedTabCount = surpriseMode ? giftedCount : giftedCount + reservedCount

  const visibleItems = items.filter((item) => {
    if (hiddenItemIds.includes(item.id)) return false
    if (hideGifted && item.status === 'gifted') return false
    if (filterMode === 'available') {
      if (surpriseMode) {
        if (item.status === 'gifted') return false
      } else if (item.status !== 'available') {
        return false
      }
    }
    if (filterMode === 'gifted') {
      if (surpriseMode) {
        if (item.status !== 'gifted') return false
      } else if (item.status !== 'gifted' && item.status !== 'reserved') {
        return false
      }
    }
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
    return true
  })

  const totalHiddenCount = items.length - visibleItems.length

  return (
    <div className="space-y-4">
      {Boolean(dbError) && (
        <MaterialErrorBanner
          error={dbError}
          onDismiss={() => setDbError(null)}
          fallbackMessage="Database operation could not be saved."
        />
      )}

      {statusNotice && (
        <div className="p-3.5 rounded-2xl bg-spruce-light border border-spruce/35 text-xs font-semibold text-spruce flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {/* Filter & Visibility Controls */}
      <div className="paper-tag rounded-2xl p-3 sm:p-4 flex flex-col gap-3 border border-parchment md-elevation-1">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto p-1 bg-parchment-light rounded-xl border border-parchment scrollbar-none">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer shrink-0 min-h-[36px] ${
                filterMode === 'all'
                  ? 'bg-surface-paper text-ink shadow-2xs border border-parchment'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              All Items ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('available')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer shrink-0 min-h-[36px] ${
                filterMode === 'available'
                  ? 'bg-surface-paper text-ink shadow-2xs border border-parchment'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              Available ({displayedAvailableCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('gifted')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer shrink-0 min-h-[36px] ${
                filterMode === 'gifted'
                  ? 'bg-surface-paper text-ink shadow-2xs border border-parchment'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              {surpriseMode
                ? `Received / Gifted (${displayedGiftedTabCount})`
                : `Gifted & Reserved (${displayedGiftedTabCount})`}
            </button>
          </div>

          <div className="flex items-center gap-2 justify-end flex-wrap">
            {giftedCount > 0 && (
              <button
                type="button"
                onClick={toggleHideGifted}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer min-h-[36px] border ${
                  hideGifted
                    ? 'bg-mocha text-cotton border-mocha shadow-xs'
                    : 'bg-surface-paper text-slate-muted hover:text-ink border-parchment hover:bg-parchment-light'
                }`}
              >
                {hideGifted ? (
                  <EyeOff className="w-3.5 h-3.5 text-[#FAC846] dark:text-[#101D25]" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-caramel" />
                )}
                <span>{hideGifted ? 'Gifted: Hidden' : 'Hide Gifted'}</span>
              </button>
            )}

            {totalHiddenCount > 0 && (
              <button
                type="button"
                onClick={handleUnhideAll}
                className="text-[11px] font-semibold text-caramel hover:text-ink underline px-1 py-1 cursor-pointer transition-colors"
              >
                Show all ({totalHiddenCount} hidden)
              </button>
            )}
          </div>
        </div>

        {uniqueCategories.length > 0 && (
          <div className="flex items-center gap-2 pt-2 border-t border-parchment/60 overflow-x-auto scrollbar-none">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-muted shrink-0 flex items-center gap-1">
              <Layers className="w-3 h-3 text-caramel" />
              <span>Category:</span>
            </span>

            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer border ${
                categoryFilter === 'all'
                  ? 'bg-mocha text-cotton border-mocha font-semibold shadow-2xs'
                  : 'bg-surface-paper text-slate-muted hover:text-ink border-parchment'
              }`}
            >
              All Categories
            </button>

            {uniqueCategories.map((cat) => {
              const theme = getCategoryTheme(cat)
              const isSelected = categoryFilter === cat
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(isSelected ? 'all' : cat)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition-all shrink-0 cursor-pointer border ${
                    isSelected
                      ? `${theme.badgeClass} ring-2 ring-[#5F9B8C]/40 font-semibold shadow-2xs`
                      : 'bg-surface-paper text-slate-muted hover:text-ink border-parchment'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${theme.dotClass}`} />
                  <span>{cat}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Wishlist Items List */}
      {visibleItems.length > 0 ? (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext
            items={visibleItems.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-3">
              {visibleItems.map((item) => (
                <SortableItem
                  key={item.id}
                  item={item}
                  surpriseMode={surpriseMode}
                  confirmDeleteId={confirmDeleteId}
                  setConfirmDeleteId={setConfirmDeleteId}
                  onEdit={() => openEditModal(item)}
                  onDelete={handleDeleteItem}
                  onToggleHide={toggleHideSpecificItem}
                  isIndividuallyHidden={hiddenItemIds.includes(item.id)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="paper-tag rounded-3xl p-10 text-center space-y-3 border border-parchment md-elevation-1">
          <div className="w-12 h-12 rounded-2xl bg-parchment-light text-caramel flex items-center justify-center mx-auto border border-parchment">
            <PackageOpen className="w-6 h-6 stroke-1 text-slate-muted" />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif font-bold text-ink text-sm sm:text-base">
              {filterMode !== 'all' || categoryFilter !== 'all'
                ? 'No items match this filter'
                : 'Your wishlist registry is empty'}
            </h3>
            <p className="text-xs text-slate-muted max-w-sm mx-auto">
              {filterMode !== 'all' || categoryFilter !== 'all'
                ? 'Try resetting the category or status filter to see other gifts.'
                : 'Paste a product link above or enter details manually to start adding wishes.'}
            </p>
          </div>
        </div>
      )}

      {/* Edit Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-[#101D25]/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-item-heading"
            onClick={(e) => e.stopPropagation()}
            className="paper-tag rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-5 border border-parchment md-elevation-4 transition-all"
          >
            <div className="flex items-center justify-between">
              <h3 id="edit-item-heading" className="text-lg font-serif font-bold text-ink">
                Edit Wishlist Item
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-xl text-slate-muted hover:text-ink hover:bg-parchment-light cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Product Title *
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Price
                  </label>
                  <input
                    type="text"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    placeholder="e.g. 74.00"
                    className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Currency
                  </label>
                  <select
                    value={editCurrency}
                    onChange={(e) => setEditCurrency(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel cursor-pointer min-h-[42px]"
                  >
                    {CURRENCIES.map((curr) => (
                      <option key={curr} value={curr}>
                        {curr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Category &amp; Color Tag
                </label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel cursor-pointer min-h-[42px]"
                >
                  {CATEGORY_GROUPS.map((group) => (
                    <optgroup key={group.name} label={group.name}>
                      {group.items.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Store Product Link (optional)
                </label>
                <input
                  type="text"
                  inputMode="url"
                  value={editProductUrl}
                  onChange={(e) => setEditProductUrl(e.target.value)}
                  placeholder="https://store.example.com/product"
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Image URL (optional)
                </label>
                <input
                  type="text"
                  inputMode="url"
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  placeholder="https://...image.jpg"
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-parchment">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !editTitle.trim()}
                  className="posh-button-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer min-h-[40px]"
                >
                  {savingEdit ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function SortableItem({
  item,
  surpriseMode,
  confirmDeleteId,
  setConfirmDeleteId,
  onEdit,
  onDelete,
  onToggleHide,
  isIndividuallyHidden,
}: {
  item: WishlistItem
  surpriseMode?: boolean
  confirmDeleteId: string | null
  setConfirmDeleteId: (id: string | null) => void
  onEdit: () => void
  onDelete: (id: string) => void
  onToggleHide: (id: string) => void
  isIndividuallyHidden: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  })
  const [imgError, setImgError] = useState(false)
  const [prevImgUrl, setPrevImgUrl] = useState(item.image_url)

  if (prevImgUrl !== item.image_url) {
    setPrevImgUrl(item.image_url)
    setImgError(false)
  }

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
  }

  const isGifted = item.status === 'gifted'
  const isReserved = item.status === 'reserved'
  const categoryTheme = getCategoryTheme(item.category)

  const formattedPrice =
    item.price_amount != null && item.price_amount > 0
      ? formatCurrencyAmount(item.price_amount, item.price_currency || 'USD')
      : item.price

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`paper-tag rounded-2xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4 transition-all border border-parchment md-elevation-1 ${
        isDragging
          ? 'shadow-xl ring-2 ring-[#5F9B8C]/50 opacity-95 scale-[1.01]'
          : `${categoryTheme.borderAccentClass} hover:md-elevation-2`
      } ${isGifted ? 'opacity-85' : ''}`}
    >
      <button
        {...attributes}
        {...listeners}
        type="button"
        aria-label="Drag to reorder"
        className="cursor-grab active:cursor-grabbing text-slate-muted hover:text-ink focus:outline-none p-2 rounded-xl hover:bg-parchment-light transition-colors shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center"
      >
        <GripVertical className="w-4 h-4 text-slate-muted/70" />
      </button>

      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-parchment-light relative shrink-0 border border-parchment">
        {item.image_url && !imgError ? (
          <Image
            src={item.image_url}
            alt={item.title || 'Product'}
            fill
            sizes="80px"
            onError={() => setImgError(true)}
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-muted">
            <PackageOpen className="w-6 h-6 stroke-1 text-caramel/65" />
          </div>
        )}
        {isGifted && (
          <div className="absolute inset-0 bg-[#233C4B]/45 backdrop-blur-xs flex items-center justify-center">
            <span className="text-[10px] font-bold badge-olivine px-2 py-0.5 rounded-full uppercase tracking-wider">
              Gifted
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-xs sm:text-sm font-serif font-bold text-ink truncate max-w-sm">
            {item.title || 'Untitled Wish'}
          </h3>

          {isGifted && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-spruce bg-spruce-light px-2 py-0.5 rounded-full border border-spruce/30">
              <CheckCircle2 className="w-3 h-3 text-spruce" />
              Gifted
            </span>
          )}
          {/* Hide reservation status pill when Surprise Mode is active so surprises aren't spoiled */}
          {isReserved && !isGifted && !surpriseMode && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ribbon bg-ribbon-light px-2 py-0.5 rounded-full border border-ribbon/35">
              <Sparkles className="w-3 h-3 text-ribbon" />
              <span>Reserved</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs text-slate-muted flex-wrap">
          {formattedPrice && (
            <span className="font-semibold text-ink font-mono">{formattedPrice}</span>
          )}
          {item.category && item.category !== 'All Gifts' && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${categoryTheme.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
              <span>{item.category}</span>
            </span>
          )}
          {item.product_url && item.product_url !== 'https://wishlink.me' && (
            <a
              href={item.product_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-caramel hover:text-ink transition-colors"
            >
              <span>Store Link</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onEdit}
          title="Edit item details"
          aria-label="Edit item details"
          className="p-2 text-slate-muted hover:text-ink hover:bg-parchment-light rounded-xl transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Pencil className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onToggleHide(item.id)}
          title={isIndividuallyHidden ? 'Show item' : 'Hide from studio view'}
          aria-label={isIndividuallyHidden ? 'Show item' : 'Hide from studio view'}
          className="p-2 text-slate-muted hover:text-ink hover:bg-parchment-light rounded-xl transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          {isIndividuallyHidden ? (
            <Eye className="w-4 h-4 text-caramel" />
          ) : (
            <EyeOff className="w-4 h-4" />
          )}
        </button>

        {confirmDeleteId === item.id ? (
          <div className="flex items-center gap-1 bg-ribbon-light p-1 rounded-xl border border-ribbon/35">
            <span className="text-[10px] text-ribbon font-semibold px-1 max-w-[170px] leading-tight">
              {isReserved ? 'Active gifter reservation will be cancelled. Delete?' : 'Delete?'}
            </span>
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              className="px-2 py-1 rounded-lg bg-[#FF7D2D] text-[#142530] text-[10px] font-bold hover:bg-[#FF8F4A] cursor-pointer"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="px-2 py-1 rounded-lg bg-surface-paper text-ink text-[10px] font-semibold border border-parchment cursor-pointer"
            >
              No
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteId(item.id)}
            title="Delete item"
            aria-label="Delete item"
            className="p-2 text-slate-muted hover:text-ribbon hover:bg-ribbon-light rounded-xl transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  )
}
