import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import SortableAddresses, { AddressItem } from '@/components/SortableAddresses'
import { getCurrentUser } from '@/lib/dal/auth'
import { ShieldCheck, AlertCircle } from 'lucide-react'

export default async function AddressesPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  const supabase = await createClient()
  const { data: addresses, error } = await supabase
    .from('addresses')
    .select(
      'id, user_id, label, full_address, recipient_name, street_line_1, street_line_2, city, region, postal_code, country, phone, delivery_notes, is_default, priority'
    )
    .eq('user_id', user.id)
    .order('priority', { ascending: true })

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
            Shipping Destinations
          </h1>
          <p className="text-xs sm:text-sm text-slate-muted mt-0.5">
            Your residential addresses remain completely private until you explicitly disclose one
            for a reserved gift.
          </p>
        </div>

        <div className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-spruce-light text-spruce text-xs font-semibold border border-spruce/30 shadow-2xs">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Never Publicly Exposed</span>
        </div>
      </div>

      {error ? (
        <div className="paper-tag rounded-3xl p-8 text-center border border-ribbon/35 bg-ribbon-light space-y-2">
          <AlertCircle className="w-8 h-8 text-ribbon mx-auto" aria-hidden="true" />
          <h2 className="text-sm font-serif font-bold text-ink">
            Unable to load saved delivery addresses
          </h2>
          <p className="text-xs text-slate-muted">
            Please refresh the page or re-verify your session if two-factor authentication is active.
          </p>
        </div>
      ) : (
        <SortableAddresses initialAddresses={(addresses || []) as AddressItem[]} userId={user.id} />
      )}
    </div>
  )
}
