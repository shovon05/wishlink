import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AddWishlistItemForm from '@/components/AddWishlistItemForm'
import SortableWishlist, { WishlistItem } from '@/components/SortableWishlist'
import RegistryProfileBar from '@/components/RegistryProfileBar'
import { getCurrentUser, getCurrentOwnerProfile } from '@/lib/dal/auth'
import { ExternalLink, PackageOpen, MapPin, AlertCircle } from 'lucide-react'

const INITIAL_PAGE_SIZE = 100

export default async function DashboardPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  const profile = await getCurrentOwnerProfile()
  if (profile && profile.onboarding_completed === false) {
    redirect('/onboarding')
  }

  const supabase = await createClient()

  const [{ data: items, count: exactTotalCount, error: itemsError }, { count: addressCount }] =
    await Promise.all([
      supabase
        .from('wishlist_items')
        .select(
          'id, user_id, product_url, title, image_url, price, price_amount, price_currency, category, priority, notes, sort_order, status, created_at',
          { count: 'exact' }
        )
        .eq('user_id', user.id)
        .order('sort_order', { ascending: true })
        .range(0, INITIAL_PAGE_SIZE - 1),
      supabase
        .from('addresses')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id),
    ])

  const totalCount = exactTotalCount ?? items?.length ?? 0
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
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/${profile.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface-paper border border-parchment hover:border-[#5F9B8C] text-ink hover:bg-parchment-light transition-colors shadow-2xs cursor-pointer"
            >
              <span>Preview Public Registry</span>
              <ExternalLink className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface-paper border border-parchment hover:border-caramel text-slate-muted hover:text-ink transition-colors shadow-2xs"
            >
              <span>Visibility: {profile.visibility === 'signed_in' ? 'Signed-in' : profile.visibility}</span>
            </Link>
          </div>
        )}
      </div>

      {/* Onboarding completion nudge: require saving a private address before sharing */}
      {(addressCount ?? 0) === 0 && (
        <div className="paper-tag rounded-2xl p-4 sm:p-5 border border-[#FAC846]/70 bg-[#FFF8DF]/70 dark:bg-[#2B2718]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-ribbon shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-serif font-bold text-ink">
                Add a private delivery address before sharing your link
              </p>
              <p className="text-xs text-slate-muted leading-relaxed">
                Your address stays hidden from your public profile and is only shared per gift when
                you approve a request.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/addresses"
            className="posh-button-primary px-4 py-2 rounded-xl text-xs font-semibold shrink-0 self-start sm:self-center"
          >
            Add Address
          </Link>
        </div>
      )}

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
              Drag handles or use arrow buttons to reorder your list, edit details, or remove items.
            </p>
          </div>
        </div>

        {itemsError ? (
          <div className="paper-tag rounded-3xl p-8 text-center border border-ribbon/35 bg-ribbon-light space-y-2">
            <AlertCircle className="w-8 h-8 text-ribbon mx-auto" aria-hidden="true" />
            <h3 className="text-sm font-serif font-bold text-ink">
              Unable to load your wishlist items
            </h3>
            <p className="text-xs text-slate-muted">
              A database error occurred while loading your registry. Please refresh the page.
            </p>
          </div>
        ) : items && items.length > 0 ? (
          <SortableWishlist
            items={items as WishlistItem[]}
            totalCount={totalCount}
            surpriseMode={isSurprise}
          />
        ) : (
          <div className="paper-tag rounded-3xl p-10 sm:p-14 text-center space-y-3 border border-parchment">
            <div className="w-12 h-12 rounded-2xl bg-parchment-light border border-parchment flex items-center justify-center mx-auto text-slate-muted">
              <PackageOpen className="w-6 h-6 stroke-1 text-caramel" aria-hidden="true" />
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
