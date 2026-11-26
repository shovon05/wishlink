import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import OnboardingForm from './OnboardingForm'
import { Sparkles } from 'lucide-react'

export default async function OnboardingPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch current profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('username, pet_name, onboarding_completed')
    .eq('id', user.id)
    .single()

  // If user already finished onboarding and claimed their handle, redirect to dashboard
  if (profile?.onboarding_completed) {
    redirect('/dashboard')
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-cotton px-4 py-12 selection:bg-blush/40 selection:text-ink transition-colors">
      <div className="w-full max-w-md paper-tag rounded-3xl p-6 sm:p-9 space-y-6 border border-parchment md-elevation-2">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-caramel-light border border-caramel/30 flex items-center justify-center mx-auto text-caramel shadow-xs">
            <Sparkles className="w-7 h-7 text-caramel stroke-[2.2]" />
          </div>
          <h1 className="text-2xl font-serif font-bold text-ink">
            Claim Your Unique Handle
          </h1>
          <p className="text-xs text-slate-muted max-w-xs mx-auto leading-relaxed">
            Choose your permanent bio-link username. Friends will use this to browse and reserve items from your wishlist.
          </p>
        </div>

        <OnboardingForm userId={user.id} petName={profile?.pet_name ?? null} />
      </div>
    </main>
  )
}
