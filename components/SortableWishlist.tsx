'use client'

import { useState, useMemo } from 'react'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable'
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
  Layers
} from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { getCategoryTheme } from '@/lib/category-theme'

export interface WishlistItem {
  id: string
  user_id: string
  product_url: string
  title: string | null
  image_url: string | null
  price: string | null
  category: string | null
  sort_order: number
  status: 'available' | 'reserved' | 'gifted'
  created_at?: string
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

  const [hideGifted, setHideGifted] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return localStorage.getItem('wishlink_hide_gifted_pref') === 'true'
    } catch {
      return false
    }
  })

  const [hiddenItemIds, setHiddenItemIds] = useState<string[]>([])

  const toggleHideGifted = () => {
    const nextVal = !hideGifted
    setHideGifted(nextVal)
    try {
      localStorage.setItem('wishlink_hide_gifted_pref', String(nextVal))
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
          p_item_ids: newItems.map((i) => i.id)
        })

        if (rpcError) {
          const updates = newItems.map((item, index) =>
            supabase.from('wishlist_items').update({ sort_order: index }).eq('id', item.id)
          )
          const results = await Promise.all(updates)
          const failedResult = results.find(r => r.error)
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
        const serverRes = await fetch(`/api/wishlist/item?id=${itemId}`, { method: 'DELETE' }).catch(() => null)
        if (serverRes && serverRes.ok) { router.refresh(); return; }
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

  // Unique categories in current wishlist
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
  const availableCount = items.filter((i) => i.status === 'available').length

  const visibleItems = items.filter((item) => {
    // 1. Explicitly hidden individual items
    const isIndividuallyHidden = hiddenItemIds.includes(item.id)
    if (isIndividuallyHidden) return false

    // 2. Global hide gifted items toggle
    if (hideGifted && item.status === 'gifted') return false

    // 3. Tab filter
    if (filterMode === 'available' && item.status !== 'available') return false
    if (filterMode === 'gifted' && item.status !== 'gifted' && item.status !== 'reserved') return false

    // 4. Category filter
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

      {/* Editorial Filter & Visibility Controls */}
      <div className="paper-tag rounded-2xl p-3 sm:p-4 flex flex-col gap-3 border border-parchment md-elevation-1">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto p-1 bg-parchment-light/60 dark:bg-[#14251D] rounded-xl border border-parchment/60 scrollbar-none">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer shrink-0 min-h-[36px] ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-[#1B3227] text-ink shadow-2xs border border-parchment/70'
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
                  ? 'bg-white dark:bg-[#1B3227] text-ink shadow-2xs border border-parchment/70'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              Available ({availableCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('gifted')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer shrink-0 min-h-[36px] ${
                filterMode === 'gifted'
                  ? 'bg-white dark:bg-[#1B3227] text-ink shadow-2xs border border-parchment/70'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              Gifted & Reserved ({giftedCount + reservedCount})
            </button>
          </div>

          {/* Hide Gifted Toggle & Hidden Counter */}
          <div className="flex items-center gap-2 justify-end flex-wrap">
            {giftedCount > 0 && (
              <button
                type="button"
                onClick={toggleHideGifted}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer min-h-[36px] ${
                  hideGifted
                    ? 'bg-mocha text-cotton shadow-xs'
                    : 'bg-white dark:bg-[#14251D] text-slate-muted hover:text-ink border border-parchment hover:bg-parchment-light dark:hover:bg-[#1B3227]'
                }`}
              >
                {hideGifted ? <EyeOff className="w-3.5 h-3.5 text-blush" /> : <Eye className="w-3.5 h-3.5 text-caramel" />}
                <span>{hideGifted ? 'Gifted: Hidden' : 'Hide Gifted'}</span>
              </button>
            )}

            {totalHiddenCount > 0 && (
              <button
                type="button"
                onClick={handleUnhideAll}
                className="text-[11px] font-semibold text-caramel hover:text-mocha underline px-1 py-1 cursor-pointer transition-colors"
              >
                Unhide {totalHiddenCount} {totalHiddenCount === 1 ? 'item' : 'items'}
              </button>
            )}
          </div>
        </div>

        {/* Category Themed Filtering Strip (if multiple categories present) */}
        {uniqueCategories.length > 0 && (
          <div className="flex items-center gap-2 pt-2 border-t border-parchment/50 overflow-x-auto scrollbar-none">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-muted shrink-0 flex items-center gap-1">
              <Layers className="w-3 h-3 text-caramel" />
              <span>Theme:</span>
            </span>

            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all shrink-0 cursor-pointer border ${
                categoryFilter === 'all'
                  ? 'bg-mocha text-cotton border-mocha font-semibold shadow-2xs'
                  : 'bg-parchment-light/60 dark:bg-[#14251D] text-slate-muted hover:text-ink border-parchment'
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
                      ? `${theme.badgeClass} ring-2 ring-caramel/40 font-semibold shadow-2xs`
                      : 'bg-white dark:bg-[#14251D] text-slate-muted hover:text-ink border-parchment'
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
          <SortableContext items={visibleItems.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {visibleItems.map((item) => (
                <SortableItem 
                  key={item.id} 
                  item={item} 
                  surpriseMode={surpriseMode} 
                  confirmDeleteId={confirmDeleteId}
                  setConfirmDeleteId={setConfirmDeleteId}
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
          <div className="w-12 h-12 rounded-2xl bg-parchment-light dark:bg-[#162920] text-caramel flex items-center justify-center mx-auto border border-parchment">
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
                : 'Paste a product link above or enter details manually to start curating.'}
            </p>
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
  onDelete,
  onToggleHide,
  isIndividuallyHidden,
}: {
  item: WishlistItem
  surpriseMode?: boolean
  confirmDeleteId: string | null
  setConfirmDeleteId: (id: string | null) => void
  onDelete: (id: string) => void
  onToggleHide: (id: string) => void
  isIndividuallyHidden: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 1,
  }

  const isGifted = item.status === 'gifted'
  const isReserved = item.status === 'reserved'
  const categoryTheme = getCategoryTheme(item.category)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`paper-tag rounded-2xl p-3 sm:p-4 flex items-center gap-3 sm:gap-4 transition-all border border-parchment md-elevation-1 ${
        isDragging 
          ? 'shadow-xl ring-2 ring-caramel/40 opacity-95 scale-[1.01]' 
          : `${categoryTheme.borderAccentClass} hover:md-elevation-2`
      } ${isGifted ? 'opacity-85' : ''}`}
    >
      {/* Drag Handle with touch target */}
      <button
        {...attributes}
        {...listeners}
        type="button"
        aria-label="Drag to reorder"
        className="cursor-grab active:cursor-grabbing text-slate-muted hover:text-ink focus:outline-none p-2 rounded-xl hover:bg-parchment-light dark:hover:bg-[#1B3227] transition-colors shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center"
      >
        <GripVertical className="w-4 h-4 text-slate-muted/60" />
      </button>

      {/* Item Image with Fallback */}
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-parchment-light dark:bg-[#14251D] relative shrink-0 border border-parchment">
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.title || 'Product'}
            fill
            sizes="80px"
            className="object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-muted">
            <PackageOpen className="w-6 h-6 stroke-1 text-caramel/60" />
          </div>
        )}
        {isGifted && (
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-2xs flex items-center justify-center">
            <span className="text-[10px] font-bold text-white bg-spruce px-2 py-0.5 rounded-full uppercase tracking-wider">
              Gifted
            </span>
          </div>
        )}
      </div>

      {/* Item Details */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-xs sm:text-sm font-serif font-bold text-ink truncate max-w-sm">
            {item.title || 'Untitled Wish'}
          </h3>
          
          {/* Status Badges */}
          {isGifted && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-spruce bg-spruce-light dark:bg-[#15251E] px-2 py-0.5 rounded-full border border-spruce/30">
              <CheckCircle2 className="w-3 h-3 text-spruce" />
              Gifted
            </span>
          )}
          {isReserved && !isGifted && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ribbon bg-ribbon-light dark:bg-[#2A1719] px-2 py-0.5 rounded-full border border-ribbon/30">
              <Sparkles className="w-3 h-3 text-ribbon" />
              <span>{surpriseMode ? 'Surprise Reserved' : 'Reserved'}</span>
            </span>
          )}
        </div>

        {/* Price & Category */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs text-slate-muted flex-wrap">
          {item.price && (
            <span className="font-semibold text-ink font-mono">
              {item.price}
            </span>
          )}
          {item.category && item.category !== 'All Gifts' && (
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${categoryTheme.badgeClass}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
              <span>{item.category}</span>
            </span>
          )}
          {item.product_url && item.product_url !== 'https://wishlink.me' && (
            <a
              href={item.product_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-caramel hover:text-mocha transition-colors"
            >
              <span>Store Link</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onToggleHide(item.id)}
          title={isIndividuallyHidden ? 'Unhide item' : 'Hide from view'}
          className="p-2 text-slate-muted hover:text-ink hover:bg-parchment-light dark:hover:bg-[#1B3227] rounded-xl transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
        >
          {isIndividuallyHidden ? (
            <Eye className="w-4 h-4 text-caramel" />
          ) : (
            <EyeOff className="w-4 h-4" />
          )}
        </button>

        {confirmDeleteId === item.id ? (
          <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/40 p-1 rounded-xl border border-rose-200 dark:border-rose-900/50">
            <span className="text-[10px] text-rose-700 dark:text-rose-300 font-semibold px-1">Delete?</span>
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="px-2 py-1 rounded-lg bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-[10px] font-semibold border border-stone-300 dark:border-stone-700 cursor-pointer"
            >
              No
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteId(item.id)}
            title="Delete item"
            className="p-2 text-slate-muted hover:text-error hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  )
}
