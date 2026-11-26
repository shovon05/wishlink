'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { getCategoryTheme } from '@/lib/category-theme'
import { formatCurrencyAmount } from '@/lib/currency'
import { Gift, CheckCircle2, PackageOpen, Search, Layers, X } from 'lucide-react'

export interface PublicWishlistItem {
  id: string
  title: string | null
  image_url: string | null
  price: string | null
  price_amount?: number | null
  price_currency?: string | null
  category: string | null
  status: 'available' | 'reserved' | 'gifted'
}

export default function PublicWishlistCatalog({
  items,
  username,
  petName,
  surpriseMode,
}: {
  items: PublicWishlistItem[]
  username: string
  petName: string
  surpriseMode: boolean
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>()
    items.forEach((i) => {
      if (i.category && i.category.trim() && i.category !== 'All Gifts') {
        set.add(i.category.trim())
      }
    })
    return Array.from(set)
  }, [items])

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
        const searchableTitle = isReservedSecret ? 'surprise gift reserved' : (item.title || '').toLowerCase()
        const searchableCat = (item.category || '').toLowerCase()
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
        <PackageOpen className="w-12 h-12 mx-auto text-caramel/60 stroke-[1.5]" />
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
            <Search className="w-4 h-4 text-slate-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items or categories..."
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
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                availabilityFilter === 'all'
                  ? 'bg-surface-paper text-ink shadow-2xs'
                  : 'text-slate-muted hover:text-ink'
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setAvailabilityFilter('available')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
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
              <Layers className="w-3 h-3 text-caramel" />
              <span>Category:</span>
            </span>

            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all shrink-0 cursor-pointer border ${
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
            const displayTitle =
              surpriseMode && isReserved ? 'Surprise Gift (Reserved)' : item.title || 'Gift Item'
            const displayImage = surpriseMode && isReserved ? null : item.image_url
            const formattedNumeric =
              item.price_amount != null && item.price_amount > 0
                ? formatCurrencyAmount(item.price_amount, item.price_currency || 'USD')
                : ''
            const displayPrice =
              surpriseMode && isReserved ? 'Mystery Price' : formattedNumeric || item.price
            const categoryTheme = getCategoryTheme(item.category)

            return (
              <div
                key={item.id}
                className={`paper-tag rounded-3xl overflow-hidden flex flex-col border border-parchment md-elevation-1 transition-all ${
                  isReserved
                    ? 'opacity-75 grayscale-[25%] border-dashed'
                    : `${categoryTheme.borderAccentClass} hover:md-elevation-2`
                }`}
              >
                <div className="relative aspect-square w-full bg-parchment-light overflow-hidden">
                  {displayImage ? (
                    <Image
                      src={displayImage}
                      alt={displayTitle}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover transition-transform duration-500 hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-muted gap-2 text-xs">
                      <PackageOpen className="w-10 h-10 text-caramel/40 stroke-[1.2]" />
                      <span>{surpriseMode && isReserved ? 'Hidden for unboxing' : 'No product photo'}</span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {item.category && item.category !== 'All Gifts' && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold shadow-xs backdrop-blur-xs border ${categoryTheme.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
                        <span>{item.category}</span>
                      </span>
                    )}
                    {isReserved && (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold badge-sun shadow-xs flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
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

                    {displayPrice ? (
                      <p className="text-xs font-mono font-semibold text-caramel">{displayPrice}</p>
                    ) : (
                      <p className="text-[11px] text-slate-muted italic">Price not listed</p>
                    )}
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
                    ) : (
                      <Link
                        href={`/${username}/gift/${item.id}`}
                        className="posh-button-primary w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer"
                      >
                        <Gift className="w-3.5 h-3.5 text-[#FAC846] dark:text-[#142530]" />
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
