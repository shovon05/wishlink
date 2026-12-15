'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import SafeProductImage from '@/components/SafeProductImage'
import { getCategoryTheme } from '@/lib/category-theme'
import { formatCurrencyAmount } from '@/lib/currency'
import { getSafeHttpUrl } from '@/lib/url-utils'
import {
  Gift,
  CheckCircle2,
  PackageOpen,
  Search,
  Layers,
  X,
  ExternalLink,
  Star,
} from 'lucide-react'

export interface PublicWishlistItem {
  id: string
  title: string | null
  image_url: string | null
  price: string | null
  price_amount?: number | null
  price_currency?: string | null
  category: string | null
  product_url?: string | null
  priority?: 'most_wanted' | 'normal' | 'nice_to_have' | string | null
  status: 'available' | 'reserved' | 'gifted'
}

export default function PublicWishlistCatalog({
  items: initialItems,
  totalCount,
  username,
  petName,
  surpriseMode,
  acceptingGifts = true,
}: {
  items: PublicWishlistItem[]
  totalCount?: number
  username: string
  petName: string
  surpriseMode: boolean
  acceptingGifts?: boolean
}) {
  const [items] = useState<PublicWishlistItem[]>(initialItems)
  const [searchQuery, setSearchQuery] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>()
    items.forEach((i) => {
      if (
        i.category &&
        i.category.trim() &&
        i.category !== 'All Gifts' &&
        !(surpriseMode && i.status === 'reserved')
      ) {
        set.add(i.category.trim())
      }
    })
    return Array.from(set)
  }, [items, surpriseMode])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      if (availabilityFilter === 'available' && item.status !== 'available') {
        return false
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false
      }
      if (q) {
        const isReservedSecret = surpriseMode && item.status === 'reserved'
        const searchableTitle = isReservedSecret
          ? 'surprise gift reserved'
          : (item.title || '').toLowerCase()
        const searchableCat = isReservedSecret ? '' : (item.category || '').toLowerCase()
        if (!searchableTitle.includes(q) && !searchableCat.includes(q)) {
          return false
        }
      }
      return true
    })
  }, [items, availabilityFilter, categoryFilter, searchQuery, surpriseMode])

  if (items.length === 0) {
    return (
      <div className="paper-tag rounded-3xl p-12 text-center border border-parchment md-elevation-1 space-y-3">
        <PackageOpen className="w-12 h-12 mx-auto text-caramel/60 stroke-[1.5]" aria-hidden="true" />
        <h3 className="text-base font-serif font-bold text-ink">No wishes published yet</h3>
        <p className="text-xs text-slate-muted max-w-sm mx-auto leading-relaxed">
          {petName} hasn&apos;t added any gifts to this registry yet. Check back soon!
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Search & Filter Toolbar */}
      <div className="paper-tag rounded-2xl p-3.5 sm:p-4 border border-parchment space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items or categories…"
              aria-label="Search wishlist items"
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-parchment bg-surface-paper text-xs text-ink placeholder:text-slate-muted/70 focus:outline-none focus:border-caramel min-h-[38px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-muted hover:text-ink cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex p-1 rounded-xl bg-parchment-light border border-parchment text-xs shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setAvailabilityFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                availabilityFilter === 'all'
                  ? 'bg-surface-paper text-ink shadow-2xs'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              All ({totalCount ?? items.length})
            </button>
            <button
              type="button"
              onClick={() => setAvailabilityFilter('available')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                availabilityFilter === 'available'
                  ? 'bg-surface-paper text-ink shadow-2xs'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              Available ({items.filter((i) => i.status === 'available').length})
            </button>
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
              className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors shrink-0 cursor-pointer border ${
                categoryFilter === 'all'
                  ? 'bg-mocha text-cotton border-mocha shadow-2xs'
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
      </div>

      {/* Filtered Results Grid */}
      {filteredItems.length === 0 ? (
        <div className="paper-tag rounded-3xl p-10 text-center border border-parchment space-y-2">
          <p className="font-serif font-bold text-ink text-base">No matching wishes found</p>
          <p className="text-xs text-slate-muted">
            Try clearing your search or switching back to all categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('')
              setAvailabilityFilter('all')
              setCategoryFilter('all')
            }}
            className="mt-2 px-4 py-2 rounded-xl bg-parchment-light border border-parchment text-xs font-semibold text-ink hover:border-caramel cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const isReserved = item.status === 'reserved'
            const isRedacted = surpriseMode && isReserved
            const displayTitle = isRedacted ? 'Surprise Gift (Reserved)' : item.title || 'Gift Item'
            const displayImage = isRedacted ? null : item.image_url
            const formattedNumeric =
              item.price_amount != null && item.price_amount > 0
                ? formatCurrencyAmount(item.price_amount, item.price_currency || 'USD')
                : ''
            const displayPrice = isRedacted ? 'Mystery Price' : formattedNumeric || item.price
            const categoryTheme = getCategoryTheme(isRedacted ? null : item.category)
            const safeStoreUrl = isRedacted ? null : getSafeHttpUrl(item.product_url)
            const hasStoreLink = Boolean(
              safeStoreUrl &&
                safeStoreUrl !== 'https://wishlink.me' &&
                safeStoreUrl !== 'https://wishlink.me/'
            )

            return (
              <div
                key={item.id}
                className={`paper-tag rounded-3xl overflow-hidden flex flex-col border border-parchment md-elevation-1 transition-shadow ${
                  isReserved
                    ? 'opacity-75 grayscale-[25%] border-dashed'
                    : `${categoryTheme.borderAccentClass} hover:md-elevation-2`
                }`}
              >
                <div className="relative aspect-square w-full bg-parchment-light overflow-hidden">
                  <SafeProductImage
                    src={displayImage}
                    alt={displayTitle}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                    fallbackLabel={isRedacted ? 'Hidden for unboxing' : 'No product photo'}
                  />

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {!isRedacted && item.priority === 'most_wanted' && !isReserved && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold badge-sun shadow-xs">
                        <Star className="w-3 h-3" aria-hidden="true" />
                        <span>Most Wanted</span>
                      </span>
                    )}
                    {!isRedacted && item.category && item.category !== 'All Gifts' && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold shadow-xs backdrop-blur-xs border ${categoryTheme.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
                        <span>{item.category}</span>
                      </span>
                    )}
                    {isReserved && (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold badge-sun shadow-xs flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        <span>Claimed</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <h3 className="font-serif font-bold text-sm text-ink line-clamp-2 leading-snug">
                      {displayTitle}
                    </h3>

                    <div className="flex items-center justify-between gap-2">
                      {displayPrice ? (
                        <p className="text-xs font-mono font-semibold text-caramel tabular-nums">
                          {displayPrice}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-muted italic">Price not listed</p>
                      )}

                      {hasStoreLink && safeStoreUrl && (
                        <a
                          href={safeStoreUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-muted hover:text-ink underline underline-offset-2"
                        >
                          <span>Store</span>
                          <ExternalLink className="w-3 h-3 text-caramel" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div>
                    {isReserved ? (
                      <button
                        disabled
                        type="button"
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-parchment-light text-slate-muted cursor-not-allowed text-center"
                      >
                        Claimed by another gifter
                      </button>
                    ) : !acceptingGifts ? (
                      <button
                        disabled
                        type="button"
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-parchment-light text-slate-muted cursor-not-allowed text-center"
                      >
                        Reservations paused
                      </button>
                    ) : (
                      <Link
                        href={`/${username}/gift/${item.id}`}
                        className="posh-button-primary w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                      >
                        <Gift
                          className="w-3.5 h-3.5 text-[#FAC846] dark:text-[#142530]"
                          aria-hidden="true"
                        />
                        <span>Reserve Gift</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
