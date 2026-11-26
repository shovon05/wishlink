import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AddWishlistItemForm from '@/components/AddWishlistItemForm'
import SortableWishlist from '@/components/SortableWishlist'
import RegistryProfileBar from '@/components/RegistryProfileBar'
import { ExternalLink, PackageOpen } from 'lucide-react'

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('username, pet_name, surprise_mode, onboarding_completed')
    .eq('id', user.id)
    .maybeSingle()

  if (profile && profile.onboarding_completed === false) {
    redirect('/onboarding')
  }

  const { data: items } = await supabase
    .from('wishlist_items')
    .select('*')
    .eq('user_id', user.id)
    .order('sort_order', { ascending: true })

  const totalCount = items?.length || 0
  const isSurprise = Boolean(profile?.surprise_mode)
  const reservedCount =
    items?.filter((i) => i.status === 'reserved' || i.status === 'gifted').length || 0

  return (
    <div className="space-y-8 transition-colors">
      <div className="space-y-3">
        <RegistryProfileBar
          userId={user.id}
          username={profile?.username || null}
          initialDisplayName={profile?.pet_name || null}
          initialSurpriseMode={isSurprise}
          totalCount={totalCount}
          reservedCount={reservedCount}
        />

        {profile?.username && (
          <div className="flex items-center">
            <Link
              href={`/${profile.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface-paper border border-parchment hover:border-[#5F9B8C] text-ink hover:bg-parchment-light transition-all shadow-2xs cursor-pointer"
            >
              <span>Preview Public Registry</span>
              <ExternalLink className="w-3.5 h-3.5 text-caramel" />
            </Link>
          </div>
        )}
      </div>

      {/* Add New Item Form Shell */}
      <section className="paper-tag rounded-3xl p-6 sm:p-7 border border-parchment shadow-xs">
        <AddWishlistItemForm userId={user.id} />
      </section>

      {/* Sortable Wishlist Items Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-serif font-bold text-ink">Organize &amp; Prioritize</h2>
            <p className="text-xs text-slate-muted">
              Drag handles to reorder your list, edit details, or remove items at any time.
            </p>
          </div>
        </div>

        {items && items.length > 0 ? (
          <SortableWishlist items={items} surpriseMode={isSurprise} />
        ) : (
          <div className="paper-tag rounded-3xl p-10 sm:p-14 text-center space-y-3 border border-parchment">
            <div className="w-12 h-12 rounded-2xl bg-parchment-light border border-parchment flex items-center justify-center mx-auto text-slate-muted">
              <PackageOpen className="w-6 h-6 stroke-1 text-caramel" />
            </div>
            <h3 className="text-base font-serif font-bold text-ink">
              Your registry is waiting for its first item
            </h3>
            <p className="text-xs text-slate-muted max-w-sm mx-auto leading-relaxed">
              Paste a link from any store above, or enter custom gift details manually.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
