import Link from 'next/link'
import dynamic from 'next/dynamic'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ThemeToggle from '@/components/ThemeToggle'
import { getDictionary } from '@/lib/i18n'
import {
  Gift,
  ShieldCheck,
  ArrowRight,
  Check,
  X,
  ChevronDown,
  Lock,
  Globe2,
  EyeOff,
} from 'lucide-react'

const InteractiveFlowShowcase = dynamic(
  () => import('@/components/InteractiveFlowShowcase'),
  {
    loading: () => (
      <div className="paper-tag rounded-3xl p-8 border border-parchment text-center text-xs text-slate-muted">
        Loading interactive workflow preview…
      </div>
    ),
  }
)

type HomeProps = {
  searchParams?: Promise<{ home?: string }>
}

export default async function Home({ searchParams }: HomeProps) {
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const allowSignedInHome = resolvedSearchParams?.home === '1'

  const cookieStore = await cookies()
  const hasSupabaseCookie = cookieStore.getAll().some((c) => c.name.startsWith('sb-'))

  let user: { id: string } | null = null
  if (hasSupabaseCookie) {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    user = data.user

    if (user && !allowSignedInHome) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('username, onboarding_completed')
        .eq('id', user.id)
        .maybeSingle()

      if (!profile || profile.username?.startsWith('user_') || profile.onboarding_completed === false) {
        redirect('/onboarding')
      } else {
        redirect('/dashboard')
      }
    }
  }

  const dict = getDictionary('en')

  const comparisonRows = [
    {
      feature: 'Delivery address privacy',
      traditional: 'Exposes your full name, city, and street address publicly or to any guest.',
      wishlink: 'Isolated by Row-Level Security. Only disclosed per gift after your explicit approval.',
    },
    {
      feature: 'Store flexibility',
      traditional: 'Confines your wishlist to one marketplace or warehouse catalog.',
      wishlink: 'Works with any online store globally across USD, EUR, GBP, BDT, INR, and JPY.',
    },
    {
      feature: 'Gifter friction',
      traditional: 'Requires friends and relatives to sign up or install an app first.',
      wishlink: 'Zero account needed. Visitors reserve an item in seconds from any browser.',
    },
    {
      feature: 'Duplicate prevention & surprises',
      traditional: 'Double-buys happen frequently, or reservation lists spoil the surprise.',
      wishlink: 'Atomic reservations prevent duplicates; Spoiler Mode redacts reserved items server-side.',
    },
  ]

  const faqs = [
    {
      question: 'How do friends ship gifts if my address stays private?',
      answer:
        'When someone reserves an item on your Wishlink, you receive a private request alert. You pick which saved destination and which fields to approve for that specific reservation, and your friend views that snapshot on a private fragment-token ticket. You can revoke further access at any time.',
    },
    {
      question: 'Do friends or relatives need an account to buy me something?',
      answer:
        'No. Anyone with your link can open it on phone or desktop, reserve an available wish anonymously or with a short note, optionally add an email for approval updates, and receive their private delivery ticket without signing up.',
    },
    {
      question: 'Can I save products from local shops or international currencies?',
      answer:
        'Yes. Paste any HTTP/HTTPS product link and Wishlink extracts title, photo, price, and currency automatically. If a boutique website blocks automated previews, you can enter or adjust details manually.',
    },
    {
      question: 'Can I keep gifts a surprise until I open them?',
      answer:
        'Yes. Enable Spoiler Mode in your studio header. Reserved item details are redacted server-side on your public page and hidden in your notifications while still letting you approve shipping requests.',
    },
  ]

  return (
    <main className="min-h-screen bg-cotton text-ink flex flex-col justify-between selection:bg-[#FAC846]/45 selection:text-[#233C4B]">
      {/* Sticky Minimal Header */}
      <header className="border-b border-parchment bg-surface-paper/90 backdrop-blur-md sticky top-0 z-30 shadow-2xs transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-8 h-8 rounded-xl bg-mocha text-cotton flex items-center justify-center shadow-xs border border-parchment group-hover:scale-105 transition-transform">
              <Gift
                className="w-4 h-4 text-[#FAC846] dark:text-[#101D25] stroke-[2.2]"
                aria-hidden="true"
              />
            </div>
            <span className="font-serif font-bold text-lg text-ink tracking-tight">Wishlink</span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Primary navigation">
            <a
              href="#how-it-works"
              className="hidden sm:inline-flex text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-2.5 py-1.5 rounded-xl hover:bg-parchment-light"
            >
              How it works
            </a>
            <Link
              href="/about"
              className="text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-2.5 py-1.5 rounded-xl hover:bg-parchment-light"
            >
              Privacy Model
            </Link>

            <ThemeToggle />

            {user ? (
              <Link
                href="/dashboard"
                className="posh-button-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Open Studio
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden sm:inline-flex px-3 py-2 text-xs font-semibold text-slate-muted hover:text-ink transition-colors"
                >
                  {dict.nav.signIn}
                </Link>
                <Link
                  href="/login"
                  className="posh-button-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {dict.nav.getStarted}
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Editorial Split Section */}
      <section className="coastal-grid-bg border-b border-parchment">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-16 sm:pb-20 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-8 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-paper border border-parchment text-xs font-semibold text-ink shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#5F9B8C]" aria-hidden="true" />
                <span>Private universal wishlist</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-ink tracking-tight leading-[1.06]">
                One wishlist link from any store,{' '}
                <span className="text-[#C84B06] dark:text-[#FF7D2D] italic">
                  without posting your address.
                </span>
              </h1>
            </div>

            <div className="lg:col-span-4 space-y-5">
              <p className="text-sm sm:text-base text-slate-muted leading-relaxed">
                Collect items from any website around the world. Friends reserve gifts without
                signing up, duplicate purchases stay blocked, and you approve each delivery address
                privately.
              </p>

              <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2.5">
                <Link
                  href={user ? '/dashboard' : '/login'}
                  className="posh-button-primary inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-semibold cursor-pointer min-h-[46px]"
                >
                  <span>{user ? 'Go to My Studio' : 'Claim Your Wishlink'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center px-5 py-3.5 rounded-2xl text-xs sm:text-sm font-semibold bg-surface-paper border border-parchment text-ink hover:border-[#5F9B8C] transition-colors min-h-[46px]"
                >
                  See Privacy Flow
                </a>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-xs font-semibold text-ink flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#FF7D2D]" aria-hidden="true" />
                <span>Try the interactive Wishlink workflow right here:</span>
              </p>
              <p className="text-[11px] font-mono text-slate-muted">
                No sign-up for friends &middot; Free to create
              </p>
            </div>
            <InteractiveFlowShowcase />
          </div>
        </div>
      </section>

      {/* Three Clear Capabilities */}
      <section id="how-it-works" className="py-16 sm:py-20 bg-cotton scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
              Built for real-world gifting across borders and stores
            </h2>
            <p className="text-sm text-slate-muted leading-relaxed">
              Every part of Wishlink separates what your friends need to pick a gift from the
              personal details you only want to share when shipping is confirmed.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-3.5 border border-parchment">
              <div className="w-10 h-10 rounded-xl bg-[#E8F3F0] dark:bg-[#173134] border border-[#5F9B8C]/40 flex items-center justify-center text-caramel">
                <Globe2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-serif font-bold text-ink">Any store, any currency</h3>
              <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
                Paste links from global marketplaces or small local shops in USD, EUR, GBP, BDT,
                INR, JPY, and more. Edit titles or images manually anytime.
              </p>
            </div>

            <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-3.5 border border-parchment">
              <div className="w-10 h-10 rounded-xl bg-[#FFF8DF] dark:bg-[#2B2718] border border-[#FAC846]/60 flex items-center justify-center text-[#233C4B] dark:text-[#FAC846]">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-serif font-bold text-ink">Per-request address vault</h3>
              <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
                Addresses are isolated by PostgreSQL Row-Level Security and 2FA assurance. Only you
                decide which fields a gifter sees—and you can revoke access later.
              </p>
            </div>

            <div className="paper-tag rounded-3xl p-6 sm:p-7 space-y-3.5 border border-parchment">
              <div className="w-10 h-10 rounded-xl bg-[#FFF1E6] dark:bg-[#352116] border border-[#FF7D2D]/45 flex items-center justify-center text-ribbon">
                <EyeOff className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-serif font-bold text-ink">Zero duplicates or spoilers</h3>
              <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
                Reservations lock atomically so two friends never buy the same item. Switch on
                Spoiler Mode to redact reserved item details server-side until celebration day.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-16 sm:py-20 border-t border-parchment bg-parchment-light/50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
              Why Wishlink instead of an ordinary registry link
            </h2>
            <p className="text-sm text-slate-muted">
              Store registries prioritize checkout lock-in. Wishlink puts recipient safety first.
            </p>
          </div>

          <div className="paper-tag rounded-3xl border border-parchment overflow-hidden">
            <div className="hidden md:grid grid-cols-12 border-b border-parchment bg-parchment-light px-6 py-3.5 text-xs font-semibold text-slate-muted">
              <div className="col-span-3">Capability</div>
              <div className="col-span-4 text-ribbon">Typical Store Registry</div>
              <div className="col-span-5 text-spruce">Wishlink</div>
            </div>

            <div className="divide-y divide-parchment">
              {comparisonRows.map((row) => (
                <div
                  key={row.feature}
                  className="grid grid-cols-1 md:grid-cols-12 px-5 sm:px-6 py-4 sm:py-5 gap-3 text-xs items-start"
                >
                  <div className="md:col-span-3 font-serif font-bold text-sm text-ink">
                    {row.feature}
                  </div>
                  <div className="md:col-span-4 text-slate-muted flex items-start gap-2 leading-relaxed">
                    <X className="w-4 h-4 text-ribbon shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{row.traditional}</span>
                  </div>
                  <div className="md:col-span-5 text-ink font-medium flex items-start gap-2 leading-relaxed">
                    <Check className="w-4 h-4 text-spruce shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{row.wishlink}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive FAQ Accordion */}
      <section className="py-16 sm:py-20 border-t border-parchment bg-cotton">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
              Common questions
            </h2>
            <p className="text-sm text-slate-muted">
              Clear answers about shipping privacy, reservations, and stores.
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq) => (
              <details
                key={faq.question}
                className="group paper-tag rounded-2xl border border-parchment overflow-hidden"
              >
                <summary className="flex items-center justify-between gap-4 p-5 cursor-pointer list-none font-serif font-bold text-sm sm:text-base text-ink select-none">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="w-4 h-4 text-caramel shrink-0 transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="px-5 pb-5 text-xs sm:text-sm text-slate-muted leading-relaxed border-t border-parchment/50 mt-0 pt-3">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA Card */}
      <section className="py-16 px-4 border-t border-parchment bg-parchment-light/40">
        <div className="max-w-4xl mx-auto paper-tag rounded-3xl p-8 sm:p-12 border border-parchment flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-spruce-light border border-spruce/30 text-[11px] font-semibold text-spruce">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ready in under 60 seconds</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
              Create your private Wishlink today.
            </h2>
            <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
              Reserve your permanent handle, add wishes from any store, and keep your residential
              address under your control.
            </p>
          </div>

          <Link
            href={user ? '/dashboard' : '/login'}
            className="posh-button-rose inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-semibold cursor-pointer shrink-0 min-h-[48px]"
          >
            <span>{user ? 'Open Studio' : 'Get Started Free'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-parchment py-9 text-xs text-slate-muted bg-surface-paper">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4 text-[#FF7D2D]" aria-hidden="true" />
            <span className="font-serif font-bold text-ink">Wishlink</span>
            <span>Private universal wishlist &amp; gift coordination</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/about" className="hover:text-ink transition-colors">
              About
            </Link>
            <Link href="/privacy" className="hover:text-ink transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-ink transition-colors">
              Terms
            </Link>
            <Link
              href={user ? '/dashboard' : '/login'}
              className="hover:text-ink transition-colors font-semibold text-ink"
            >
              {user ? 'Dashboard' : 'Sign In'}
            </Link>
          </div>
        </div>
      </footer>
    </main>
  )
}
