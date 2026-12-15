import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Gift, LogOut, ExternalLink } from 'lucide-react'
import NotificationBell from '@/components/NotificationBell'
import MyGiftReservations from '@/components/MyGiftReservations'
import ThemeToggle from '@/components/ThemeToggle'
import { DashboardDesktopNav, DashboardMobileNav } from '@/components/DashboardNav'
import { getCurrentUser, getCurrentOwnerProfile } from '@/lib/dal/auth'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  const profile = await getCurrentOwnerProfile()

  if (!profile || profile.username?.startsWith('user_') || profile.onboarding_completed === false) {
    redirect('/onboarding')
  }

  const username = profile.username

  return (
    <div className="min-h-screen bg-cotton flex flex-col selection:bg-[#FAC846]/45 selection:text-[#233C4B]">
      {/* Top Studio Header */}
      <header className="border-b border-parchment bg-surface-paper/95 backdrop-blur-md sticky top-0 z-30 shadow-2xs transition-colors">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <Link href="/?home=1" className="flex items-center gap-2.5 group" title="Wishlink Home">
              <div className="w-8 h-8 rounded-xl bg-mocha text-cotton flex items-center justify-center shadow-xs border border-parchment group-hover:scale-105 transition-transform">
                <Gift
                  className="w-4 h-4 text-[#FAC846] dark:text-[#101D25] stroke-[2.2]"
                  aria-hidden="true"
                />
              </div>
              <span className="font-serif font-bold text-lg text-ink tracking-tight">Wishlink</span>
            </Link>

            <Link
              href={`/${username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-slate-muted hover:text-ink bg-parchment-light hover:border-[#5F9B8C] transition-colors border border-parchment shadow-2xs"
            >
              <span>wishlink.me/{username}</span>
              <ExternalLink className="w-3 h-3 text-caramel" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href={`/${username}`}
              target="_blank"
              rel="noopener noreferrer"
              title="View your public wishlist"
              aria-label="View your public wishlist"
              className="sm:hidden p-2 text-slate-muted hover:text-ink hover:bg-parchment-light rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <ExternalLink className="w-4 h-4 text-caramel" aria-hidden="true" />
            </Link>

            <ThemeToggle />
            <MyGiftReservations />
            <NotificationBell userId={user.id} />

            <div className="w-px h-5 bg-parchment hidden sm:block" />

            <form action="/auth/signout" method="post" className="hidden sm:block">
              <button
                type="submit"
                className="text-xs font-semibold text-slate-muted hover:text-ribbon transition-colors flex items-center gap-1.5 cursor-pointer px-2.5 py-1.5 rounded-xl hover:bg-parchment-light min-h-[36px]"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </form>

            <form action="/auth/signout" method="post" className="sm:hidden">
              <button
                type="submit"
                title="Sign Out"
                aria-label="Sign Out"
                className="p-2 text-slate-muted hover:text-ribbon hover:bg-ribbon-light rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>

        <DashboardDesktopNav />
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 sm:pb-12">
        {children}
      </main>

      <DashboardMobileNav />
    </div>
  )
}
