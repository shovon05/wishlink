import { redirect } from 'next/navigation'
import { getCurrentUser, getCurrentOwnerProfile } from '@/lib/dal/auth'
import SettingsForm from './SettingsForm'

export default async function SettingsPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  const profile = await getCurrentOwnerProfile()
  if (!profile) {
    redirect('/onboarding')
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
          Profile, Privacy &amp; Data
        </h1>
        <p className="text-xs sm:text-sm text-slate-muted mt-0.5">
          Control who can view your wishlist, manage language preferences, export your data, or
          permanently delete your account.
        </p>
      </div>

      <SettingsForm initialProfile={profile} userEmail={user.email ?? null} />
    </div>
  )
}
