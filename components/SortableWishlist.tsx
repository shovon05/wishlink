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
  ArrowUp,
  ArrowDown,
  Star,
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import SafeProductImage from '@/components/SafeProductImage'
import { getCategoryTheme } from '@/lib/category-theme'
import { formatCurrencyAmount, parsePriceString } from '@/lib/currency'
import { CATEGORY_GROUPS, CURRENCIES } from '@/components/AddWishlistItemForm'
import { validateHttpUrl, getSafeHttpUrl } from '@/lib/url-utils'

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
  priority?: 'most_wanted' | 'normal' | 'nice_to_have' | null
  notes?: string | null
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

export default function SortableWishlist({
  items: initialItems,
  totalCount: initialTotalCount,
  surpriseMode = false,
}: {
  items: WishlistItem[]
  totalCount?: number
  surpriseMode?: boolean
}) {
  const [items, setItems] = useState<WishlistItem[]>(initialItems)
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount ?? initialItems.length)
  const [prevInitialItems, setPrevInitialItems] = useState(initialItems)

  if (prevInitialItems !== initialItems) {
    setPrevInitialItems(initialItems)
    setItems(initialItems)
    setTotalCount(initialTotalCount ?? initialItems.length)
  }

  const [filterMode, setFilterMode] = useState<'all' | 'available' | 'gifted'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [dbError, setDbError] = useState<unknown | null>(null)
  const [statusNotice, setStatusNotice] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)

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
  const [editPriority, setEditPriority] = useState<'most_wanted' | 'normal' | 'nice_to_have'>('normal')
  const [editProductUrl, setEditProductUrl] = useState('')
  const [editImageUrl, setEditImageUrl] = useState('')
  const [editNotes, setEditNotes] = useState('')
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
    setEditPriority(
      item.priority === 'most_wanted' || item.priority === 'nice_to_have'
        ? item.priority
        : 'normal'
    )
    setEditProductUrl(item.product_url === 'https://wishlink.me' ? '' : item.product_url || '')
    setEditImageUrl(item.image_url || '')
    setEditNotes(item.notes || '')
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

  const isFiltered =
    filterMode !== 'all' ||
    categoryFilter !== 'all' ||
    hiddenItemIds.length > 0 ||
    (hideGifted && items.some((i) => i.status === 'gifted'))

  const persistReorder = async (newItems: WishlistItem[], previousItems: WishlistItem[]) => {
    setItems(newItems)
    try {
      const { error: rpcError } = await supabase.rpc('reorder_wishlist_items', {
        p_item_ids: newItems.map((i) => i.id),
      })

      if (rpcError) {
        setItems(previousItems)
        setDbError(rpcError)
        return
      }
      router.refresh()
    } catch (err) {
      setItems(previousItems)
      setDbError(err)
    }
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    if (isFiltered) return
    const { active, over } = event
    if (!over || active.id === over.id) return

    setDbError(null)
    const oldIndex = items.findIndex((item) => item.id === active.id)
    const newIndex = items.findIndex((item) => item.id === over.id)

    if (oldIndex !== -1 && newIndex !== -1) {
      const previousItems = [...items]
      const newItems = arrayMove(items, oldIndex, newIndex)
      await persistReorder(newItems, previousItems)
    }
  }

  const handleMoveItem = async (itemId: string, direction: -1 | 1) => {
    if (isFiltered) return
    const index = items.findIndex((i) => i.id === itemId)
    const target = index + direction
    if (index === -1 || target < 0 || target >= items.length) return
    setDbError(null)
    const previousItems = [...items]
    const newItems = arrayMove(items, index, target)
    await persistReorder(newItems, previousItems)
  }

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const handleDeleteItem = async (itemId: string) => {
    setDbError(null)
    setConfirmDeleteId(null)
    const previousItems = items
    setItems((prev) => prev.filter((i) => i.id !== itemId))
    setHiddenItemIds((prev) => prev.filter((id) => id !== itemId))
    try {
      const serverRes = await fetch(`/api/wishlist/item?id=${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      })
      if (!serverRes.ok) {
        const errJson = await serverRes.json().catch(() => ({}))
        setItems(previousItems)
        setDbError(errJson.error || 'Unable to delete item.')
        return
      }
      setTotalCount((c) => Math.max(0, c - 1))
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

    const validatedProductUrl = validateHttpUrl(editProductUrl)
    if (validatedProductUrl === null) {
      setDbError('Please enter a valid http:// or https:// store link.')
      return
    }
    const resolvedUrl = validatedProductUrl || 'https://wishlink.me'

    const validatedImageUrl = validateHttpUrl(editImageUrl)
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
        priority: editPriority,
        notes: editNotes.trim() || null,
      }

      const serverRes = await fetch('/api/wishlist/item', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingItem.id, ...updates }),
      })

      if (!serverRes.ok) {
        const payload = await serverRes.json().catch(() => ({}))
        throw new Error(payload.error || 'Unable to update item.')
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

  const handleLoadMore = async () => {
    if (loadingMore) return
    setLoadingMore(true)
    setDbError(null)
    try {
      const res = await fetch(`/api/wishlist/item?limit=100&offset=${items.length}`)
      const payload = (await res.json().catch(() => ({}))) as {
        items?: WishlistItem[]
        totalCount?: number
        error?: string
      }
      if (!res.ok) {
        throw new Error(payload.error || 'Unable to load more items.')
      }
      if (Array.isArray(payload.items)) {
        setItems((prev) => {
          const seen = new Set(prev.map((i) => i.id))
          const next = [...prev]
          for (const item of payload.items!) {
            if (!seen.has(item.id)) next.push(item)
          }
          return next
        })
      }
      if (typeof payload.totalCount === 'number') {
        setTotalCount(payload.totalCount)
      }
    } catch (err) {
      setDbError(err)
    } finally {
      setLoadingMore(false)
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
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl bg-spruce-light border border-spruce/35 text-xs font-semibold text-spruce flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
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
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 min-h-[36px] ${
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
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 min-h-[36px] ${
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
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 min-h-[36px] ${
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
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer min-h-[36px] border ${
                  hideGifted
                    ? 'bg-mocha text-cotton border-mocha shadow-xs'
                    : 'bg-surface-paper text-slate-muted hover:text-ink border-parchment hover:bg-parchment-light'
                }`}
              >
                {hideGifted ? (
                  <EyeOff className="w-3.5 h-3.5 text-[#FAC846] dark:text-[#101D25]" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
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
              <Layers className="w-3 h-3 text-caramel" aria-hidden="true" />
              <span>Category:</span>
            </span>

            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors shrink-0 cursor-pointer border ${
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
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition-colors shrink-0 cursor-pointer border ${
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

        {isFiltered && items.length > 1 && (
          <p className="text-[11px] text-slate-muted pt-1 border-t border-parchment/50">
            Reordering is paused while filters or hidden items are active. Switch to{' '}
            <button
              type="button"
              onClick={() => {
                setFilterMode('all')
                setCategoryFilter('all')
                setHiddenItemIds([])
                if (hideGifted) toggleHideGifted()
              }}
              className="text-caramel font-semibold underline cursor-pointer"
            >
              All Items
            </button>{' '}
            to reorder safely.
          </p>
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
              {visibleItems.map((item, idx) => (
                <SortableItem
                  key={item.id}
                  item={item}
                  index={idx}
                  totalVisible={visibleItems.length}
                  reorderEnabled={!isFiltered}
                  surpriseMode={surpriseMode}
                  confirmDeleteId={confirmDeleteId}
                  setConfirmDeleteId={setConfirmDeleteId}
                  onEdit={() => openEditModal(item)}
                  onDelete={handleDeleteItem}
                  onMoveUp={() => handleMoveItem(item.id, -1)}
                  onMoveDown={() => handleMoveItem(item.id, 1)}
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
            <PackageOpen className="w-6 h-6 stroke-1 text-slate-muted" aria-hidden="true" />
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

      {items.length < totalCount && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="px-5 py-2.5 rounded-xl border border-parchment bg-surface-paper hover:bg-parchment-light text-xs font-semibold text-ink cursor-pointer inline-flex items-center gap-2 min-h-[40px]"
          >
            {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            <span>
              {loadingMore
                ? 'Loading more wishes…'
                : `Load more wishes (${items.length} of ${totalCount})`}
            </span>
          </button>
        </div>
      )}

      {/* Edit Item Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 bg-[#101D25]/60 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
          onClick={() => setEditingItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-item-heading"
            onClick={(e) => e.stopPropagation()}
            className="paper-tag rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 space-y-5 border border-parchment md-elevation-4 transition-colors"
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
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label htmlFor="edit-item-title" className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Product Title *
                </label>
                <input
                  id="edit-item-title"
                  type="text"
                  required
                  maxLength={250}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-item-price" className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Price
                  </label>
                  <input
                    id="edit-item-price"
                    type="text"
                    maxLength={50}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    placeholder="e.g. 74.00…"
                    className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                  />
                </div>
                <div>
                  <label htmlFor="edit-item-currency" className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Currency
                  </label>
                  <select
                    id="edit-item-currency"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-item-category" className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Category &amp; Color Tag
                  </label>
                  <select
                    id="edit-item-category"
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
                  <label htmlFor="edit-item-priority" className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Priority Level
                  </label>
                  <select
                    id="edit-item-priority"
                    value={editPriority}
                    onChange={(e) =>
                      setEditPriority(
                        e.target.value as 'most_wanted' | 'normal' | 'nice_to_have'
                      )
                    }
                    className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel cursor-pointer min-h-[42px]"
                  >
                    <option value="most_wanted">Most Wanted</option>
                    <option value="normal">Standard Wish</option>
                    <option value="nice_to_have">Nice to Have</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="edit-item-url" className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Store Product Link (optional)
                </label>
                <input
                  id="edit-item-url"
                  type="text"
                  inputMode="url"
                  value={editProductUrl}
                  onChange={(e) => setEditProductUrl(e.target.value)}
                  placeholder="https://store.example.com/product…"
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                />
              </div>

              <div>
                <label htmlFor="edit-item-image" className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Image URL (optional)
                </label>
                <input
                  id="edit-item-image"
                  type="text"
                  inputMode="url"
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  placeholder="https://…image.jpg…"
                  className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[42px]"
                />
              </div>

              <div>
                <label htmlFor="edit-item-notes" className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Private Owner Note (optional)
                </label>
                <input
                  id="edit-item-notes"
                  type="text"
                  maxLength={500}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Size, color, or personal note…"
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
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Saving…</span>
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
  index,
  totalVisible,
  reorderEnabled,
  surpriseMode,
  confirmDeleteId,
  setConfirmDeleteId,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  onToggleHide,
  isIndividuallyHidden,
}: {
  item: WishlistItem
  index: number
  totalVisible: number
  reorderEnabled: boolean
  surpriseMode?: boolean
  confirmDeleteId: string | null
  setConfirmDeleteId: (id: string | null) => void
  onEdit: () => void
  onDelete: (id: string) => void
  onMoveUp: () => void
  onMoveDown: () => void
  onToggleHide: (id: string) => void
  isIndividuallyHidden: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !reorderEnabled,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
  }

  const isGifted = item.status === 'gifted'
  const isReserved = item.status === 'reserved'
  const categoryTheme = getCategoryTheme(item.category)
  const safeStoreUrl = getSafeHttpUrl(item.product_url)

  const formattedPrice =
    item.price_amount != null && item.price_amount > 0
      ? formatCurrencyAmount(item.price_amount, item.price_currency || 'USD')
      : item.price

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`paper-tag rounded-2xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4 transition-shadow border border-parchment md-elevation-1 ${
        isDragging
          ? 'shadow-xl ring-2 ring-[#5F9B8C]/50 opacity-95 scale-[1.01]'
          : `${categoryTheme.borderAccentClass} hover:md-elevation-2`
      } ${isGifted ? 'opacity-85' : ''}`}
    >
      <div className="flex flex-col items-center gap-0.5 shrink-0">
        {reorderEnabled && (
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            aria-label="Move item up"
            className="p-1 text-slate-muted hover:text-ink disabled:opacity-25 cursor-pointer rounded-md"
          >
            <ArrowUp className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
        <button
          {...(reorderEnabled ? attributes : {})}
          {...(reorderEnabled ? listeners : {})}
          type="button"
          disabled={!reorderEnabled}
          aria-label={reorderEnabled ? 'Drag to reorder' : 'Clear filters to reorder'}
          title={reorderEnabled ? 'Drag to reorder' : 'Clear filters to reorder'}
          className={`p-1.5 rounded-xl transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center ${
            reorderEnabled
              ? 'cursor-grab active:cursor-grabbing text-slate-muted hover:text-ink hover:bg-parchment-light'
              : 'cursor-not-allowed text-slate-muted/35'
          }`}
        >
          <GripVertical className="w-4 h-4" aria-hidden="true" />
        </button>
        {reorderEnabled && (
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === totalVisible - 1}
            aria-label="Move item down"
            className="p-1 text-slate-muted hover:text-ink disabled:opacity-25 cursor-pointer rounded-md"
          >
            <ArrowDown className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-parchment-light relative shrink-0 border border-parchment">
        <SafeProductImage
          src={item.image_url}
          alt={item.title || 'Product'}
          sizes="80px"
          className="object-cover"
        />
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

          {item.priority === 'most_wanted' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold badge-sun">
              <Star className="w-2.5 h-2.5" aria-hidden="true" />
              <span>Most Wanted</span>
            </span>
          )}

          {isGifted && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold badge-olivine border border-[#A0C382]">
              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
              <span>Received</span>
            </span>
          )}

          {isReserved && !surpriseMode && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold badge-sun">
              <span>Reserved</span>
            </span>
          )}

          {isReserved && surpriseMode && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-parchment-light text-slate-muted border border-parchment">
              <Sparkles className="w-2.5 h-2.5 text-caramel" aria-hidden="true" />
              <span>Surprise Active</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 text-xs text-slate-muted flex-wrap">
          {formattedPrice && (
            <span className="font-mono font-semibold text-caramel tabular-nums">
              {formattedPrice}
            </span>
          )}

          {item.category && item.category !== 'All Gifts' && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${categoryTheme.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
              <span>{item.category}</span>
            </span>
          )}

          {safeStoreUrl && safeStoreUrl !== 'https://wishlink.me' && safeStoreUrl !== 'https://wishlink.me/' && (
            <a
              href={safeStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] hover:text-ink underline underline-offset-2 transition-colors"
            >
              <span>Store link</span>
              <ExternalLink className="w-3 h-3 text-caramel" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {isGifted && (
          <button
            type="button"
            onClick={() => onToggleHide(item.id)}
            title={isIndividuallyHidden ? 'Show item' : 'Hide gifted item from view'}
            aria-label={isIndividuallyHidden ? 'Show item' : 'Hide gifted item from view'}
            className="p-2 rounded-xl text-slate-muted hover:text-ink hover:bg-parchment-light transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onEdit}
          title="Edit item"
          aria-label="Edit item"
          className="p-2 rounded-xl text-slate-muted hover:text-ink hover:bg-parchment-light transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          <Pencil className="w-4 h-4" aria-hidden="true" />
        </button>

        {confirmDeleteId === item.id ? (
          <div className="flex items-center gap-1 bg-ribbon-light p-1 rounded-xl border border-ribbon/35">
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              className="px-2 py-1 rounded-lg bg-[#FF7D2D] text-[#142530] text-[10px] font-bold hover:bg-[#FF8F4A] cursor-pointer"
            >
              Delete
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
            onClick={() => setConfirmDeleteId(item.id)}
            title="Remove item"
            aria-label="Remove item"
            className="p-2 rounded-xl text-slate-muted hover:text-ribbon hover:bg-ribbon-light transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
