import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import GiftReservationForm from '@/components/GiftReservationForm'
import ThemeToggle from '@/components/ThemeToggle'
import SafeProductImage from '@/components/SafeProductImage'
import { isValidUuid } from '@/lib/username-utils'
import { getCategoryTheme } from '@/lib/category-theme'
import { formatCurrencyAmount } from '@/lib/currency'
import { getSafeHttpUrl } from '@/lib/url-utils'
import { ExternalLink, ShieldCheck, ArrowLeft, PackageOpen, PauseCircle } from 'lucide-react'

type Props = {
  params: Promise<{ username: string; itemId: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  return {
    title: `Reserve Gift for @${username} — Wishlink`,
    description: 'Reserve a wishlist gift safely without exposing private delivery addresses.',
    robots: {
      index: false,
      follow: false,
    },
  }
}

interface PublicGiftItemRow {
  id: string
  username: string
  pet_name: string | null
  accepting_gifts: boolean
  title: string | null
  image_url: string | null
  price: string | null
  price_amount: number | null
  price_currency: string | null
  category: string | null
  product_url: string | null
  priority: string | null
  status: string
}

export default async function GiftPage({ params }: Props) {
  const { username, itemId } = await params
  if (!isValidUuid(itemId)) {
    notFound()
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_public_gift_item', {
    p_username: username,
    p_item_id: itemId,
  })

  if (error || !data) {
    notFound()
  }

  const item = (Array.isArray(data) ? data[0] : data) as PublicGiftItemRow | undefined
  if (!item) {
    notFound()
  }

  const petName = item.pet_name || item.username

  if (item.status !== 'available' || !item.accepting_gifts) {
    const isPaused = item.status === 'available' && !item.accepting_gifts
    return (
      <main className="min-h-screen bg-cotton flex items-center justify-center p-4 selection:bg-blush/40 selection:text-ink transition-colors">
        <div className="max-w-md w-full paper-tag rounded-3xl p-8 text-center space-y-4 border border-parchment">
          <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-caramel border border-parchment">
            {isPaused ? (
              <PauseCircle className="w-7 h-7 stroke-1" aria-hidden="true" />
            ) : (
              <PackageOpen className="w-7 h-7 stroke-1" aria-hidden="true" />
            )}
          </div>
          <h1 className="text-xl font-serif font-bold text-ink">
            {isPaused ? 'Reservations are temporarily paused' : 'This item is no longer available'}
          </h1>
          <p className="text-sm text-slate-muted leading-relaxed">
            {isPaused
              ? `${petName} has paused new gift requests on their registry for now.`
              : `Another gifter may have just reserved this gift, or ${petName} updated their registry.`}
          </p>
          <div className="pt-2">
            <Link
              href={`/${item.username}`}
              className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to {petName}&apos;s registry</span>
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const categoryTheme = getCategoryTheme(item.category)
  const formattedPrice =
    (item.price_amount != null && item.price_amount > 0
      ? formatCurrencyAmount(item.price_amount, item.price_currency || 'USD')
      : '') || item.price
  const safeStoreUrl = getSafeHttpUrl(item.product_url)
  const hasRealStoreUrl = Boolean(safeStoreUrl && safeStoreUrl !== 'https://wishlink.me' && safeStoreUrl !== 'https://wishlink.me/')

  return (
    <main className="min-h-screen bg-cotton py-8 sm:py-14 px-4 selection:bg-blush/40 selection:text-ink transition-colors">
      <div className="max-w-xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/${item.username}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-1.5 rounded-full hover:bg-parchment-light border border-transparent hover:border-parchment"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
            <span>Return to {petName}&apos;s registry</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-spruce bg-spruce-light px-3 py-1 rounded-full border border-spruce/30">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Private Request</span>
            </span>
            <ThemeToggle />
          </div>
        </div>

        {/* Item Summary Card */}
        <section
          className={`paper-tag rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5 border border-parchment shadow-xs ${categoryTheme.borderAccentClass}`}
        >
          <div className="w-28 h-28 sm:w-32 sm:h-32 shrink-0 bg-parchment-light rounded-2xl overflow-hidden relative border border-parchment shadow-2xs">
            <SafeProductImage
              src={item.image_url}
              alt={item.title || 'Product'}
              sizes="128px"
              fallbackLabel="No image"
            />
          </div>

          <div className="flex-1 text-center sm:text-left space-y-2">
            <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
              <span className="text-[11px] font-mono font-bold text-caramel uppercase tracking-wider block">
                Gifting to {petName}
              </span>
              {item.category && item.category !== 'All Gifts' && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${categoryTheme.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
                  <span>{item.category}</span>
                </span>
              )}
            </div>

            <h1 className="font-serif font-bold text-lg text-ink leading-snug">
              {item.title || 'Untitled Wishlist Item'}
            </h1>
            {formattedPrice && (
              <p className="text-base font-semibold text-caramel font-mono tabular-nums">
                {formattedPrice}
              </p>
            )}
            {hasRealStoreUrl && safeStoreUrl && (
              <a
                href={safeStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-caramel hover:text-ink font-semibold underline underline-offset-4 transition-colors"
              >
                <span>View product page on store</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </section>

        {/* Reservation Form */}
        <section className="paper-tag rounded-3xl p-6 sm:p-8 border border-parchment shadow-xs">
          <GiftReservationForm
            itemId={item.id}
            itemTitle={item.title || 'Gift Item'}
            username={item.username}
            petName={petName}
          />
        </section>
      </div>
    </main>
  )
}
