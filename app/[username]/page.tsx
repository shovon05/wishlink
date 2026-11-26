import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import ShareProfileButton from '@/components/ShareProfileButton'
import ThemeToggle from '@/components/ThemeToggle'
import PublicWishlistCatalog from '@/components/PublicWishlistCatalog'
import { cache } from 'react'
import { ShieldCheck, Gift, Sparkles, User, ArrowLeft } from 'lucide-react'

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
    <main className="min-h-screen bg-cotton pb-20 selection:bg-blush/40 selection:text-ink transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-12">

        {/* Back Link to Home */}
        <div className="flex items-center justify-between pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-1.5 rounded-full hover:bg-parchment-light border border-transparent hover:border-parchment"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>Wishlink Home</span>
          </Link>

          <ThemeToggle />
        </div>

        {/* Profile Registry Header */}
        <header className="paper-tag rounded-3xl p-6 sm:p-8 mb-8 text-center sm:text-left flex flex-col sm:flex-row items-center sm:items-start gap-6 relative overflow-hidden border border-parchment md-elevation-1">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-parchment-light border border-parchment shrink-0 shadow-xs flex items-center justify-center">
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
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-parchment-light to-parchment text-slate-muted">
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
                <p className="text-sm text-slate-muted mt-0.5 font-mono">@{profile.username}</p>
              </div>

              <div className="flex items-center justify-center sm:justify-end gap-2">
                <ShareProfileButton username={profile.username} petName={petName} />
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-3 pt-1 text-xs text-slate-muted flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-parchment-light text-ink font-semibold border border-parchment">
                <Gift className="w-3.5 h-3.5 text-caramel stroke-[2]" />
                <span>{availableCount} {availableCount === 1 ? 'wish' : 'wishes'} available</span>
              </span>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-spruce-light text-spruce font-semibold border border-spruce/30">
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
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-parchment-light text-ink border border-parchment">
                <Sparkles className="w-3 h-3 inline mr-1 text-caramel" />
                Curated
              </span>
            </h2>
            <span className="text-xs text-slate-muted font-mono">
              {items?.length || 0} total {items?.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          <PublicWishlistCatalog
            items={items || []}
            username={profile.username}
            petName={petName}
            surpriseMode={Boolean(profile.surprise_mode)}
          />
        </div>
      </div>
    </main>
  )
}
