'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Plus, Link2, Sparkles, Loader2, PackageOpen, Info, CheckCircle2 } from 'lucide-react'
import MaterialErrorBanner from '@/components/MaterialErrorBanner'
import { getCategoryTheme } from '@/lib/category-theme'
import { parsePriceString } from '@/lib/currency'

export const CATEGORY_GROUPS = [
  {
    name: 'Palette 01 · Crusta Tangerine (Gifts & Lifestyle)',
    items: ['All Gifts', 'Lifestyle & Food', 'Celebration & Gifts', 'Experiences', 'Seasonal Collection'],
  },
  {
    name: 'Palette 02 · Bright Sun (Style & Wellness)',
    items: ['Beauty & Skincare', 'Style & Fashion', 'Wellness & Self-Care', 'Jewelry & Fragrance'],
  },
  {
    name: 'Palette 03 · Olivine Sage (Home & Living)',
    items: ['Home & Bedding', 'Kitchenware & Dining', 'Garden & Outdoor', 'Ceramics & Decor', 'Organic Goods'],
  },
  {
    name: 'Palette 04 · Patina Teal (Tech & Equipment)',
    items: ['Audio & Tech', 'Electronics & Gadgets', 'Sports & Fitness', 'Travel Equipment'],
  },
  {
    name: 'Palette 05 · Blue Dianne (General & Literary)',
    items: ['Books', 'Other'],
  },
]

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'BDT', 'INR', 'JPY', 'SGD', 'AED']

function normalizeHttpUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`
  }
  return trimmed
}

function validateHttpUrl(raw: string): string | null {
  const normalized = normalizeHttpUrl(raw)
  if (!normalized) return ''
  try {
    const parsed = new URL(normalized)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.toString()
  } catch {
    return null
  }
}

export default function AddWishlistItemForm({ userId }: { userId: string }) {
  const router = useRouter()
  const supabase = createClient()

  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<unknown | null>(null)
  const [infoNotice, setInfoNotice] = useState('')
  const [successNotice, setSuccessNotice] = useState('')
  const [previewImgError, setPreviewImgError] = useState(false)
  const [preview, setPreview] = useState<{
    productUrl: string
    title: string
    image: string
    price: string
    currency: string
    category: string
  } | null>(null)

  const fetchDetails = async () => {
    const normalizedUrl = normalizeHttpUrl(url)
    if (!normalizedUrl) return

    setUrl(normalizedUrl)
    setLoading(true)
    setFormError(null)
    setInfoNotice('')
    setSuccessNotice('')
    setPreviewImgError(false)

    try {
      const res = await fetch('/api/extract-metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: normalizedUrl }),
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const serverError = new Error(data.error || 'Failed to inspect product link.')
        Object.assign(serverError, data)
        throw serverError
      }

      if (data.success === false) {
        setInfoNotice(
          data.error ||
            'Automated store inspection was restricted. Enter the item title and details below.'
        )
        setPreview({
          productUrl: normalizedUrl,
          title: '',
          image: '',
          price: '',
          currency: data.currency || 'USD',
          category: 'All Gifts',
        })
        return
      }

      let rawTitle = data.title || ''
      if (rawTitle) {
        rawTitle = rawTitle.replace(/[\u200B-\u200D\uFEFF]/g, '').trim()
      }

      let formattedPrice = ''
      let detectedCurrency = data.currency || 'USD'

      if (typeof data.price === 'number' && !isNaN(data.price) && data.price > 0) {
        formattedPrice = data.price.toString()
      } else if (typeof data.price === 'string' && data.price.trim()) {
        const parsed = parsePriceString(data.price)
        if (parsed.amount !== null) {
          formattedPrice = parsed.amount.toString()
        }
        if (!data.currency && parsed.currency) {
          detectedCurrency = parsed.currency
        }
      }

      setPreview({
        productUrl: normalizedUrl,
        title: rawTitle || '',
        image: data.image || data.image_url || '',
        price: formattedPrice,
        currency: CURRENCIES.includes(detectedCurrency) ? detectedCurrency : 'USD',
        category: data.category || 'All Gifts',
      })

      if (!rawTitle || data.isFallbackMetadata) {
        setInfoNotice(
          'This store limits automated previews. Review or fill in the item title, price, and photo below.'
        )
      }
    } catch (err: unknown) {
      setFormError(err)
      setPreview({
        productUrl: normalizedUrl,
        title: '',
        image: '',
        price: '',
        currency: 'USD',
        category: 'All Gifts',
      })
    } finally {
      setLoading(false)
    }
  }

  const handleManualOpen = () => {
    setFormError(null)
    setInfoNotice('')
    setSuccessNotice('')
    setPreviewImgError(false)
    setPreview({
      productUrl: normalizeHttpUrl(url),
      title: '',
      image: '',
      price: '',
      currency: 'USD',
      category: 'All Gifts',
    })
  }

  const handleSave = async () => {
    if (!preview) return
    const sanitizedTitle = preview.title.trim()
    if (!sanitizedTitle) {
      setFormError(new Error('Item title is required.'))
      return
    }

    const validatedProductUrl = validateHttpUrl(preview.productUrl)
    if (validatedProductUrl === null) {
      setFormError(new Error('Please enter a valid http:// or https:// store link.'))
      return
    }
    const resolvedProductUrl = validatedProductUrl || 'https://wishlink.me'

    const validatedImageUrl = validateHttpUrl(preview.image)
    if (validatedImageUrl === null) {
      setFormError(new Error('Please enter a valid http:// or https:// image URL.'))
      return
    }
    const resolvedImageUrl = validatedImageUrl || null

    const sanitizedPrice = preview.price.trim()
    const parsedPrice = parsePriceString(sanitizedPrice)
    const priceAmount =
      parsedPrice.amount !== null && parsedPrice.amount > 0 ? parsedPrice.amount : null
    const finalCurrency = preview.currency || parsedPrice.currency || 'USD'

    setSaving(true)
    setFormError(null)
    setSuccessNotice('')

    try {
      const { data: maxItem, error: maxItemError } = await supabase
        .from('wishlist_items')
        .select('sort_order')
        .eq('user_id', userId)
        .order('sort_order', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (maxItemError) {
        console.warn('Database sort_order lookup notice:', maxItemError)
      }

      const nextSortOrder = maxItem ? maxItem.sort_order + 1 : 0

      const { error: insertError } = await supabase.from('wishlist_items').insert({
        user_id: userId,
        product_url: resolvedProductUrl,
        title: sanitizedTitle,
        image_url: resolvedImageUrl,
        price: sanitizedPrice || null,
        price_amount: priceAmount,
        price_currency: finalCurrency,
        category: preview.category,
        sort_order: nextSortOrder,
      })

      if (insertError) {
        const serverRes = await fetch('/api/wishlist/item', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            product_url: resolvedProductUrl,
            title: sanitizedTitle,
            image_url: resolvedImageUrl,
            price: sanitizedPrice || null,
            price_amount: priceAmount,
            price_currency: finalCurrency,
            category: preview.category,
            sort_order: nextSortOrder,
          }),
        })

        if (!serverRes.ok) {
          const errJson = await serverRes.json().catch(() => ({}))
          throw new Error(errJson.error || insertError.message || 'Unable to save wishlist item.')
        }
      }

      setPreview(null)
      setUrl('')
      setInfoNotice('')
      setPreviewImgError(false)
      setSuccessNotice(`"${sanitizedTitle}" was added to your wishlist.`)
      setTimeout(() => setSuccessNotice(''), 3500)
      router.refresh()
    } catch (err: unknown) {
      setFormError(err)
    } finally {
      setSaving(false)
    }
  }

  const activeCategoryTheme = preview ? getCategoryTheme(preview.category) : null

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base sm:text-lg font-serif font-bold text-ink">Add to Wishlist</h2>
          <p className="text-xs text-slate-muted">
            Paste any link from an online store, or enter details manually.
          </p>
        </div>

        {!preview && (
          <button
            type="button"
            onClick={handleManualOpen}
            className="self-start sm:self-auto text-xs text-caramel hover:text-ink font-semibold transition-colors cursor-pointer py-1"
          >
            + Enter manually
          </button>
        )}
      </div>

      {Boolean(formError) && (
        <MaterialErrorBanner
          error={formError}
          onDismiss={() => setFormError(null)}
          onRetry={handleSave}
          fallbackMessage="Unable to save wishlist item to the database."
        />
      )}

      {successNotice && (
        <div className="p-3.5 rounded-2xl bg-spruce-light border border-spruce/35 text-xs font-semibold text-spruce flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      {infoNotice && (
        <div className="p-3.5 rounded-2xl bg-parchment-light border border-parchment text-xs text-slate-muted flex items-center gap-2">
          <Info className="w-4 h-4 text-caramel shrink-0" />
          <span>{infoNotice}</span>
        </div>
      )}

      {!preview && (
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-caramel pointer-events-none" />
            <input
              type="text"
              inputMode="url"
              placeholder="Paste any product link (e.g. amazon.com/..., etsy.com/...)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), fetchDetails())}
              disabled={loading}
              aria-label="Product store URL"
              className="w-full pl-10 pr-4 py-3 bg-surface-paper border border-parchment rounded-2xl text-xs sm:text-sm text-ink placeholder:text-slate-muted/75 focus:outline-none focus:border-caramel transition-all shadow-2xs min-h-[44px]"
            />
          </div>
          <button
            type="button"
            onClick={fetchDetails}
            disabled={loading || !url.trim()}
            className="posh-button-primary px-5 py-3 rounded-2xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs shrink-0 min-h-[44px]"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#FAC846] dark:text-[#142530]" />
            )}
            <span>{loading ? 'Inspecting Link...' : 'Inspect Link'}</span>
          </button>
        </div>
      )}

      {preview && (
        <div className="paper-tag rounded-3xl p-5 sm:p-6 space-y-4 bg-surface-paper border border-parchment md-elevation-1 transition-all">
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-parchment-light relative shrink-0 border border-parchment">
              {preview.image && !previewImgError ? (
                <Image
                  src={preview.image}
                  alt="Item preview"
                  fill
                  sizes="96px"
                  onError={() => setPreviewImgError(true)}
                  className="object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-muted gap-1 text-[10px]">
                  <PackageOpen className="w-6 h-6 stroke-1 text-caramel/70" />
                  <span>No image</span>
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2.5 min-w-0">
              <div>
                <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                  Product Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ceramic Pour-Over Kettle"
                  value={preview.title}
                  onChange={(e) => setPreview({ ...preview, title: e.target.value })}
                  className="w-full px-3.5 py-2 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[40px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Price / Value
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 74.00"
                    value={preview.price}
                    onChange={(e) => setPreview({ ...preview, price: e.target.value })}
                    className="w-full px-3.5 py-2 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[40px]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                    Currency
                  </label>
                  <select
                    value={preview.currency}
                    onChange={(e) => setPreview({ ...preview, currency: e.target.value })}
                    className="w-full px-3.5 py-2 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel cursor-pointer min-h-[40px]"
                  >
                    {CURRENCIES.map((curr) => (
                      <option key={curr} value={curr}>
                        {curr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-muted">
                  Category &amp; Color Tag
                </label>
                {activeCategoryTheme && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${activeCategoryTheme.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${activeCategoryTheme.dotClass}`} />
                    {activeCategoryTheme.name}
                  </span>
                )}
              </div>
              <select
                value={preview.category}
                onChange={(e) => setPreview({ ...preview, category: e.target.value })}
                className="w-full px-3.5 py-2 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel cursor-pointer min-h-[40px]"
              >
                {CATEGORY_GROUPS.map((group) => (
                  <optgroup key={group.name} label={group.name} className="font-semibold">
                    {group.items.map((cat) => (
                      <option key={cat} value={cat} className="font-normal">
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
                placeholder="https://store.example.com/item"
                value={preview.productUrl}
                onChange={(e) => setPreview({ ...preview, productUrl: e.target.value })}
                className="w-full px-3.5 py-2 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[40px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-muted block mb-1">
                Image URL (optional)
              </label>
              <input
                type="text"
                inputMode="url"
                placeholder="https://...image.jpg"
                value={preview.image}
                onChange={(e) => {
                  setPreviewImgError(false)
                  setPreview({ ...preview, image: e.target.value })
                }}
                className="w-full px-3.5 py-2 border border-parchment rounded-xl text-xs sm:text-sm bg-surface-paper text-ink focus:outline-none focus:border-caramel min-h-[40px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setPreview(null)
                setUrl('')
                setFormError(null)
                setInfoNotice('')
                setPreviewImgError(false)
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-muted hover:text-ink transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !preview.title.trim()}
              className="posh-button-primary px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Adding Item...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Add to Wishlist</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
