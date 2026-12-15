'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, ListOrdered, MapPin, Bell, ShieldCheck, SlidersHorizontal } from 'lucide-react'

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Wishlist Studio', mobileLabel: 'Wishlist', icon: ListOrdered, exact: true },
  { href: '/dashboard/addresses', label: 'Shipping Addresses', mobileLabel: 'Addresses', icon: MapPin, exact: false },
  { href: '/dashboard/notifications', label: 'Gifting Requests', mobileLabel: 'Requests', icon: Bell, exact: false },
  { href: '/dashboard/settings', label: 'Profile & Privacy', mobileLabel: 'Privacy', icon: SlidersHorizontal, exact: false },
  { href: '/dashboard/security', label: 'Security & 2FA', mobileLabel: 'Security', icon: ShieldCheck, exact: false },
]

export function DashboardDesktopNav() {
  const pathname = usePathname()

  return (
    <div className="border-t border-parchment bg-cotton/85 backdrop-blur-xs">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 flex items-center gap-1.5 overflow-x-auto py-2 scrollbar-none">
        <Link
          href="/?home=1"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-muted hover:text-ink hover:bg-surface-paper transition-colors shrink-0 min-h-[36px]"
        >
          <Home className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
          <span>Home</span>
        </Link>

        <div className="w-px h-4 bg-parchment mx-0.5 shrink-0" />

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href)

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors shrink-0 min-h-[36px] border ${
                isActive
                  ? 'bg-surface-paper text-ink border-parchment shadow-2xs ring-1 ring-[#5F9B8C]/25'
                  : 'border-transparent text-slate-muted hover:text-ink hover:bg-surface-paper/80'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 ${
                  isActive ? 'text-[#FF7D2D]' : 'text-slate-muted'
                }`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#FAC846] ml-0.5" aria-hidden="true" />
              )}
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export function DashboardMobileNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Mobile Navigation"
      className="sm:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface-paper/95 backdrop-blur-md border-t border-parchment px-1.5 py-1.5 flex items-center justify-around md-elevation-3 transition-colors"
    >
      <Link
        href="/?home=1"
        className="flex flex-col items-center justify-center gap-1 text-[10px] font-medium text-slate-muted hover:text-ink p-1.5 min-h-[48px] min-w-[48px] rounded-xl active:bg-parchment-light transition-colors"
      >
        <Home className="w-4 h-4 text-caramel" aria-hidden="true" />
        <span>Home</span>
      </Link>

      {NAV_ITEMS.map((item) => {
        const Icon = item.icon
        const isActive = item.exact
          ? pathname === item.href
          : pathname.startsWith(item.href)

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] p-1.5 min-h-[48px] min-w-[48px] rounded-xl transition-colors ${
              isActive
                ? 'font-bold text-ink bg-parchment-light'
                : 'font-medium text-slate-muted hover:text-ink active:bg-parchment-light'
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? 'text-[#FF7D2D]' : ''}`} aria-hidden="true" />
            <span>{item.mobileLabel}</span>
          </Link>
        )
      })}
    </nav>
  )
}
