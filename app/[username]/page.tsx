import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import Link from 'next/link'
import ShareProfileButton from '@/components/ShareProfileButton'
import ThemeToggle from '@/components/ThemeToggle'
import PublicWishlistCatalog, { PublicWishlistItem } from '@/components/PublicWishlistCatalog'
import MyGiftReservations from '@/components/MyGiftReservations'
import SafeProductImage from '@/components/SafeProductImage'
import { cache } from 'react'
import { ShieldCheck, Gift, Sparkles, ArrowLeft, Lock } from 'lucide-react'

type Props = {
  params: Promise<{ username: string }>
}

interface PublicProfileRow {
  access_status: 'ok' | 'requires_auth' | 'private'
  id: string | null
  username: string | null
  pet_name: string | null
  avatar_url: string | null
  bio: string | null
  surprise_mode: boolean
  visibility: 'public' | 'signed_in' | 'private'
  allow_indexing: boolean
  accepting_gifts: boolean
}

const getPublicProfile = cache(async (username: string): Promise<PublicProfileRow | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_public_profile_by_username', {
    p_username: username,
  })
  if (error || !data) return null
  const row = Array.isArray(data) ? data[0] : data
  return (row as PublicProfileRow) || null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  const profile = await getPublicProfile(username)

  if (!profile || profile.access_status !== 'ok') {
    return {
      title: 'Private Wishlist — Wishlink',
      description: 'This wishlist is private or unavailable.',
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const displayName = profile.pet_name || profile.username || username
  const fallbackImage =
    'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?q=80&w=800&auto=format&fit=crop'

  return {
    title: `${displayName}'s Wishlist — Wishlink`,
    description:
      profile.bio?.trim() ||
      `Browse ${displayName}'s private registry and reserve a gift safely without awkward address questions.`,
    robots: {
      index: Boolean(profile.allow_indexing),
      follow: Boolean(profile.allow_indexing),
    },
    openGraph: {
      title: `${displayName}'s Wishlist on Wishlink`,
      description: `Browse ${displayName}'s registry and reserve a gift safely.`,
      images: [profile.avatar_url || fallbackImage],
    },
  }
}

export default async function PublicProfilePage({ params }: Props) {
  const { username } = await params
  const profile = await getPublicProfile(username)

  if (!profile || profile.access_status === 'private') {
    notFound()
  }

  if (profile.access_status === 'requires_auth') {
    const displayName = profile.pet_name || profile.username || username
    return (
      <main className="min-h-screen bg-cotton flex items-center justify-center p-4 selection:bg-blush/40 selection:text-ink transition-colors">
        <div className="max-w-md w-full paper-tag rounded-3xl p-8 text-center space-y-5 border border-parchment md-elevation-1">
          <div className="w-14 h-14 rounded-2xl bg-parchment-light border border-parchment flex items-center justify-center mx-auto text-caramel">
            <Lock className="w-7 h-7 stroke-[1.8]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-serif font-bold text-ink">
              Sign in to view {displayName}&apos;s wishlist
            </h1>
            <p className="text-xs text-slate-muted leading-relaxed">
              The owner set this wishlist to signed-in visitors only. Sign in to browse available wishes.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <Link
              href={`/login?next=${encodeURIComponent(`/${username}`)}`}
              className="posh-button-primary px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center"
            >
              Sign In to Continue
            </Link>
            <Link
              href="/?home=1"
              className="px-5 py-2.5 rounded-xl text-xs font-semibold border border-parchment text-slate-muted hover:text-ink inline-flex items-center justify-center"
            >
              Wishlink Home
            </Link>
          </div>
        </div>
      </main>
    )
  }

  const supabase = await createClient()
  const { data: itemsData, error: itemsError } = await supabase.rpc('get_public_wishlist_items', {
    p_username: profile.username || username,
    p_limit: 100,
    p_offset: 0,
  })

  const items: PublicWishlistItem[] = Array.isArray(itemsData)
    ? (itemsData as PublicWishlistItem[])
    : []
  const totalCount =
    items.length > 0 && typeof (items[0] as { total_count?: number }).total_count === 'number'
      ? Number((items[0] as { total_count?: number }).total_count)
      : items.length

  const displayName = profile.pet_name || profile.username || username
  const canonicalUsername = profile.username || username
  const availableCount = items.filter((i) => i.status === 'available').length

  return (
    <main className="min-h-screen bg-cotton pb-20 selection:bg-blush/40 selection:text-ink transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-12">
        <div className="flex items-center justify-between gap-2 pb-4 flex-wrap">
          <Link
            href="/?home=1"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-1.5 rounded-full hover:bg-parchment-light border border-transparent hover:border-parchment"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
            <span>Wishlink Home</span>
          </Link>

          <div className="flex items-center gap-2">
            <MyGiftReservations />
            <ThemeToggle />
          </div>
        </div>

        {/* Profile Registry Header */}
        <header className="paper-tag rounded-3xl p-6 sm:p-8 mb-8 text-center sm:text-left flex flex-col sm:flex-row items-center sm:items-start gap-6 relative overflow-hidden border border-parchment md-elevation-1">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-parchment-light border border-parchment shrink-0 shadow-xs">
            <SafeProductImage
              src={profile.avatar_url}
              alt={displayName}
              sizes="112px"
              fallbackType="avatar"
              unoptimized
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="flex-1 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
                  {displayName}
                </h1>
                <p className="text-sm text-slate-muted mt-0.5 font-mono">@{canonicalUsername}</p>
              </div>

              <div className="flex items-center justify-center sm:justify-end gap-2">
                <ShareProfileButton username={canonicalUsername} petName={displayName} />
              </div>
            </div>

            {profile.bio && (
              <p className="text-xs sm:text-sm text-slate-muted leading-relaxed max-w-2xl">
                {profile.bio}
              </p>
            )}

            <div className="flex items-center justify-center sm:justify-start gap-3 pt-1 text-xs text-slate-muted flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-parchment-light text-ink font-semibold border border-parchment">
                <Gift className="w-3.5 h-3.5 text-caramel stroke-[2]" aria-hidden="true" />
                <span>
                  {availableCount} {availableCount === 1 ? 'wish' : 'wishes'} available
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-spruce-light text-spruce font-semibold border border-spruce/30">
                <ShieldCheck className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />
                <span>Per-request address privacy</span>
              </span>

              {!profile.accepting_gifts && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ribbon-light text-ribbon font-semibold border border-ribbon/30">
                  <span>New reservations paused</span>
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Wishlist Items Section */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-serif font-bold text-ink flex items-center gap-2">
              <span>Wishlist Catalog</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-parchment-light text-ink border border-parchment">
                <Sparkles className="w-3 h-3 inline mr-1 text-caramel" aria-hidden="true" />
                Curated
              </span>
            </h2>
            <span className="text-xs text-slate-muted font-mono tabular-nums">
              {totalCount} total {totalCount === 1 ? 'item' : 'items'}
            </span>
          </div>

          {itemsError ? (
            <div className="paper-tag rounded-3xl p-8 text-center border border-ribbon/30 bg-ribbon-light text-xs text-ribbon font-medium">
              Unable to load wishlist items right now. Please refresh in a moment.
            </div>
          ) : (
            <PublicWishlistCatalog
              items={items}
              totalCount={totalCount}
              username={canonicalUsername}
              petName={displayName}
              surpriseMode={Boolean(profile.surprise_mode)}
              acceptingGifts={profile.accepting_gifts !== false}
            />
          )}
        </div>
      </div>
    </main>
  )
}
