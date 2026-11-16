import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import ShareProfileButton from '@/components/ShareProfileButton'
import ThemeToggle from '@/components/ThemeToggle'
import { getCategoryTheme } from '@/lib/category-theme'
import { formatCurrencyAmount } from '@/lib/currency'
import { cache } from 'react'
import { ShieldCheck, Gift, CheckCircle2, PackageOpen, Sparkles, User, ArrowLeft } from 'lucide-react'

type Props = {
  params: Promise<{ username: string }>
}

const getProfile = cache(async (username: string) => {
  const supabase = await createClient()
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .ilike('username', username.replace(/[\\%_]/g, '\\$&'))
    .maybeSingle()

  return profile
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  const profile = await getProfile(username)

  if (!profile) {
    return {
      title: 'Registry Not Found',
      description: 'The requested wishlist profile could not be found.',
    }
  }

  const petName = profile.pet_name || profile.username
  const fallbackImage = 'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?q=80&w=800&auto=format&fit=crop'

  return {
    title: `${petName}'s Wishlist — Wishlink`,
    description: `Browse ${petName}'s private registry and reserve a gift safely without awkward address questions.`,
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      title: `${petName}'s Wishlist on Wishlink`,
      description: `Browse ${petName}'s registry and reserve a gift safely.`,
      images: [profile.avatar_url || fallbackImage],
    },
  }
}

export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params
  const profile = await getProfile(username)

  if (!profile) {
    notFound()
  }

  const supabase = await createClient()
  const { data: items } = await supabase
    .from('wishlist_items')
    .select('*')
    .eq('user_id', profile.id)
    .in('status', ['available', 'reserved'])
    .order('sort_order', { ascending: true })

  const petName = profile.pet_name || profile.username
  const avatarUrl = profile.avatar_url
  const availableCount = items?.filter((i) => i.status === 'available').length || 0

  return (
    <main className="min-h-screen bg-cotton pb-20 selection:bg-blush/50 selection:text-ink transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-12">

        {/* Back Link to Home */}
        <div className="flex items-center justify-between pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-1.5 rounded-full hover:bg-parchment-light/80 border border-transparent hover:border-parchment"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>Wishlink Home</span>
          </Link>

          <ThemeToggle />
        </div>

        {/* Profile Registry Header */}
        <header className="paper-tag rounded-3xl p-6 sm:p-8 mb-8 text-center sm:text-left flex flex-col sm:flex-row items-center sm:items-start gap-6 relative overflow-hidden border border-parchment md-elevation-1">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-parchment-light dark:bg-[#14251D] border border-parchment shrink-0 shadow-xs flex items-center justify-center">
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={petName}
                width={112}
                height={112}
                className="w-full h-full object-cover"
                unoptimized
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-parchment-light to-parchment dark:from-[#162920] dark:to-[#14251D] text-mocha/60 dark:text-[#EAD9C4]/60">
                <User className="w-10 h-10 stroke-[1.8]" />
              </div>
            )}
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
                  {petName}
                </h1>
                <p className="text-sm text-slate-muted mt-0.5">@{profile.username}</p>
              </div>

              <div className="flex items-center justify-center sm:justify-end gap-2">
                <ShareProfileButton username={profile.username} petName={petName} />
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-3 pt-1 text-xs text-slate-muted flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-parchment-light/80 dark:bg-[#162920] text-mocha dark:text-[#EAD9C4] font-semibold border border-parchment">
                <Gift className="w-3.5 h-3.5 text-caramel stroke-[2]" />
                <span>{availableCount} {availableCount === 1 ? 'wish' : 'wishes'} available</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-spruce-light dark:bg-[#14261E] text-spruce dark:text-[#8BBB93] font-semibold border border-spruce/20">
                <ShieldCheck className="w-3.5 h-3.5 stroke-[2]" />
                <span>Zero-leak delivery address privacy</span>
              </span>
            </div>
          </div>
        </header>

        {/* Wishlist Items Section */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-serif font-bold text-ink flex items-center gap-2">
              <span>Wishlist Catalog</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-parchment-light dark:bg-[#162920] text-mocha dark:text-[#EAD9C4] border border-parchment">
                <Sparkles className="w-3 h-3 inline mr-1 text-caramel" />
                Curated
              </span>
            </h2>
            <span className="text-xs text-slate-muted font-mono">
              {items?.length || 0} total {items?.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {!items || items.length === 0 ? (
            <div className="paper-tag rounded-3xl p-12 text-center border border-parchment md-elevation-1 space-y-3">
              <PackageOpen className="w-12 h-12 mx-auto text-caramel/60 stroke-[1.5]" />
              <h3 className="text-base font-serif font-bold text-ink">
                No wishes published yet
              </h3>
              <p className="text-xs text-slate-muted max-w-sm mx-auto leading-relaxed">
                {petName} hasn&apos;t added any gifts to this registry yet. Check back soon!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {items.map((item) => {
                const isReserved = item.status === 'reserved'
                const isSurpriseMode = Boolean(profile.surprise_mode)
                // When surprise mode is active, conceal reserved items to preserve unboxing secrecy
                const displayTitle = (isSurpriseMode && isReserved) ? 'Surprise Gift (Reserved)' : (item.title || 'Gift Item')
                const displayImage = (isSurpriseMode && isReserved) ? null : item.image_url
                const displayPrice = (isSurpriseMode && isReserved) 
                  ? 'Mystery Price' 
                  : (item.price_amount ? formatCurrencyAmount(item.price_amount, item.price_currency) : item.price)
                const categoryTheme = getCategoryTheme(item.category)

                return (
                  <div
                    key={item.id}
                    className={`paper-tag rounded-3xl overflow-hidden flex flex-col border border-parchment md-elevation-1 transition-all ${
                      isReserved
                        ? 'opacity-70 grayscale-[30%] border-dashed'
                        : `${categoryTheme.borderAccentClass} hover:md-elevation-2`
                    }`}
                  >
                    {/* Item Image */}
                    <div className="relative aspect-square w-full bg-parchment-light dark:bg-[#14251D] overflow-hidden">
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
                          <span>No product photo</span>
                        </div>
                      )}

                      {/* Status Badges with Category Palette */}
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {item.category && item.category !== 'All Gifts' && (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold shadow-xs backdrop-blur-xs border ${categoryTheme.badgeClass}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
                            <span>{item.category}</span>
                          </span>
                        )}
                        {isReserved && (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-mocha text-cotton shadow-xs flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Claimed</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Item Body */}
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-1.5">
                        <h3 className="font-serif font-bold text-sm text-ink line-clamp-2 leading-snug">
                          {displayTitle}
                        </h3>

                        {displayPrice ? (
                          <p className="text-xs font-mono font-semibold text-caramel">
                            {displayPrice}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-muted italic">
                            Price not listed
                          </p>
                        )}
                      </div>

                      {/* Gifter Action */}
                      <div>
                        {isReserved ? (
                          <button
                            disabled
                            type="button"
                            className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-parchment-light dark:bg-[#162920] text-slate-muted cursor-not-allowed text-center"
                          >
                            Claimed by another gifter
                          </button>
                        ) : (
                          <a
                            href={`/${profile.username}/gift/${item.id}`}
                            className="posh-button-primary w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer text-center block"
                          >
                            <Gift className="w-3.5 h-3.5 text-blush" />
                            <span>Reserve Gift</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
