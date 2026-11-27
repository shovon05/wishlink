import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import GiftReservationForm from '@/components/GiftReservationForm'
import ThemeToggle from '@/components/ThemeToggle'
import SafeProductImage from '@/components/SafeProductImage'
import { isValidUuid } from '@/lib/username-utils'
import { getCategoryTheme } from '@/lib/category-theme'
import { formatCurrencyAmount } from '@/lib/currency'
import { ExternalLink, ShieldCheck, ArrowLeft, PackageOpen } from 'lucide-react'

type Props = {
  params: Promise<{ username: string; itemId: string }>
}

export default async function GiftPage({ params }: Props) {
  const { username, itemId } = await params
  if (!isValidUuid(itemId)) {
    notFound()
  }

  const supabase = await createClient()

  // Fetch item and owner profile
  const { data: item } = await supabase
    .from('wishlist_items')
    .select('*, profiles:user_id (username, pet_name)')
    .eq('id', itemId)
    .maybeSingle()

  const ownerProfile = item?.profiles as { username?: string; pet_name?: string } | null
  if (!item || !ownerProfile?.username || ownerProfile.username.toLowerCase() !== username.toLowerCase()) {
    notFound()
  }

  const petName = ownerProfile.pet_name || ownerProfile.username

  // Unavailable item state
  if (item.status !== 'available') {
    return (
      <main className="min-h-screen bg-cotton flex items-center justify-center p-4 selection:bg-blush/40 selection:text-ink transition-colors">
        <div className="max-w-md w-full paper-tag rounded-3xl p-8 text-center space-y-4 border border-parchment">
          <div className="w-14 h-14 bg-parchment-light rounded-2xl flex items-center justify-center mx-auto text-caramel border border-parchment">
            <PackageOpen className="w-7 h-7 stroke-1" />
          </div>
          <h1 className="text-xl font-serif font-bold text-ink">
            This item is no longer available
          </h1>
          <p className="text-sm text-slate-muted leading-relaxed">
            Another gifter may have just reserved this gift, or {petName} updated their registry.
          </p>
          <div className="pt-2">
            <Link
              href={`/${ownerProfile.username}`}
              className="posh-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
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
  const hasRealStoreUrl = Boolean(item.product_url && item.product_url !== 'https://wishlink.me')

  return (
    <main className="min-h-screen bg-cotton py-8 sm:py-14 px-4 selection:bg-blush/40 selection:text-ink transition-colors">
      <div className="max-w-xl mx-auto w-full space-y-6">

        {/* Back navigation & Theme Toggle */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/${ownerProfile.username}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-1.5 rounded-full hover:bg-parchment-light border border-transparent hover:border-parchment"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>Return to {petName}&apos;s registry</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-spruce bg-spruce-light px-3 py-1 rounded-full border border-spruce/30">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Private &amp; Encrypted</span>
            </span>
            <ThemeToggle />
          </div>
        </div>

        {/* Item Summary Card with Category Accent */}
        <section className={`paper-tag rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-5 border border-parchment shadow-xs ${categoryTheme.borderAccentClass}`}>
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
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${categoryTheme.badgeClass}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
                  <span>{item.category}</span>
                </span>
              )}
            </div>

            <h2 className="font-serif font-bold text-lg text-ink leading-snug">
              {item.title || 'Untitled Wishlist Item'}
            </h2>
            {formattedPrice && (
              <p className="text-base font-semibold text-caramel font-mono tabular-nums">
                {formattedPrice}
              </p>
            )}
            {hasRealStoreUrl && (
              <a
                href={item.product_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-caramel hover:text-ink font-semibold underline underline-offset-4 transition-colors"
              >
                <span>View product page on store</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </section>

        {/* Reservation Form */}
        <section className="paper-tag rounded-3xl p-6 sm:p-8 border border-parchment shadow-xs">
          <GiftReservationForm
            itemId={item.id}
            itemTitle={item.title || 'Gift Item'}
            username={ownerProfile.username}
            petName={petName}
          />
        </section>

      </div>
    </main>
  )
}
