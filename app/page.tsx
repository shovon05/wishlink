import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ThemeToggle from '@/components/ThemeToggle'
import {
  Gift,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ShoppingBag,
  CheckCircle2,
  Lock,
  HelpCircle,
  Check,
  X,
} from 'lucide-react'

export default async function Home() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Auto-redirect authenticated users to dashboard / onboarding
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('username')
      .eq('id', user.id)
      .maybeSingle()

    if (!profile || profile.username?.startsWith('user_')) {
      redirect('/onboarding')
    } else {
      redirect('/dashboard')
    }
  }

  const supportedStores = [
    { name: 'Amazon', category: 'Everything' },
    { name: 'Etsy', category: 'Handmade & Vintage' },
    { name: 'Apple', category: 'Tech & Gadgets' },
    { name: 'Target', category: 'Home & Living' },
    { name: 'Sephora', category: 'Beauty & Skincare' },
    { name: 'Shopify Boutiques', category: 'Independent Brands' },
    { name: 'Williams Sonoma', category: 'Kitchen & Dining' },
    { name: 'Any Online Atelier', category: 'Paste Any Web URL' },
  ]

  const howItWorks = [
    {
      step: '01',
      title: 'Paste links from any website',
      description:
        'Save gifts from Amazon, independent Etsy makers, Apple, or local boutiques. Wishlink instantly pulls photos, descriptions, and live prices.',
      highlight: 'Universal link aggregator',
    },
    {
      step: '02',
      title: 'Share your single bio link',
      description:
        'Place wishlink.me/yourname on your birthday invite, wedding card, or social bio. Friends browse all your wishes in one clean, beautiful place.',
      highlight: 'No spreadsheets or awkward chats',
    },
    {
      step: '03',
      title: 'Approve deliveries privately',
      description:
        'When someone reserves an item, it locks in real-time to prevent duplicate gifts. You choose which shipping address to reveal for that specific gift.',
      highlight: 'Your address is never public',
    },
  ]

  const comparisonRows = [
    {
      feature: 'Home Address Exposure',
      traditional: 'Publicly shows your full name, city, and street to anyone with the link',
      wishlink: '100% private. Disclosed only to approved gifters after you confirm',
    },
    {
      feature: 'Store Freedom',
      traditional: 'Locks you and your friends into a single corporate retailer',
      wishlink: 'Universal. Combine items from Amazon, boutique ateliers, or custom URLs',
    },
    {
      feature: 'Duplicate Prevention',
      traditional: 'Frequent accidental double-purchases when guests forget to check off',
      wishlink: 'Instant lockouts prevent anyone else from reserving the same item',
    },
    {
      feature: 'Surprise Preservation',
      traditional: 'Spoils the surprise immediately by marking items purchased',
      wishlink: 'Optional Spoiler Mode conceals which item was picked until unboxing',
    },
  ]

  const faqs = [
    {
      question: 'How do friends send gifts if my address is not public?',
      answer:
        'When a friend clicks "Reserve Gift", we notify you privately via dashboard and email. You choose which of your saved delivery addresses to approve for that specific gift. The gifter receives a single-use encrypted delivery ticket with shipping instructions. Strangers and search engines can never see where you live.',
    },
    {
      question: 'Do my friends need to create an account or download an app?',
      answer:
        'No. Friends can browse your wishlist and reserve a gift in just one click directly from any mobile or desktop browser. No app install, no forced sign-ups.',
    },
    {
      question: 'Can I add products from any online store in the world?',
      answer:
        'Yes. Wishlink is completely universal. Simply paste a link from Amazon, boutique shops, Kickstarter, or custom shop URLs. If a boutique blocks automated crawlers, our instant manual entry lets you customize title, photo, and price in seconds.',
    },
    {
      question: 'How does Wishlink prevent duplicate gifting?',
      answer:
        'The moment someone reserves a gift, it immediately locks on your public wishlist across all devices. Other visitors see it marked as claimed, making accidental double-gifting virtually impossible.',
    },
    {
      question: 'Can I keep reserved gifts a surprise for my party?',
      answer:
        'Yes! You can enable "Surprise Mode" in your settings. When active, you approve shipping destinations without seeing which specific wishlist item was picked, keeping the gift a true surprise until you unwrap it.',
    },
    {
      question: 'Is Wishlink free to use?',
      answer:
        'Yes. Wishlink is 100% free to create, share, and manage your universal wishlists.',
    },
  ]

  return (
    <main className="min-h-screen bg-cotton flex flex-col justify-between selection:bg-blush/50 selection:text-ink">
      {/* Top Navbar */}
      <header className="border-b border-parchment/80 bg-cotton/90 dark:bg-[#0E1A15]/90 backdrop-blur-md sticky top-0 z-30 shadow-2xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-mocha text-cotton flex items-center justify-center shadow-xs border border-caramel/25 group-hover:scale-105 transition-transform">
              <Gift className="w-4 h-4 text-blush stroke-[2.2]" />
            </div>
            <span className="font-serif font-bold text-lg text-ink tracking-tight">
              Wishlink
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/about"
              className="text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-2.5 py-1.5 rounded-xl hover:bg-parchment-light/80"
            >
              About
            </Link>

            <ThemeToggle />

            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/login"
                className="px-3 py-2 text-xs font-semibold text-slate-muted hover:text-ink transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/login"
                className="posh-button-primary px-4 py-2 rounded-xl text-xs font-semibold active:scale-98 cursor-pointer"
              >
                Get Started
              </Link>
            </div>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-16 text-center space-y-8 relative">
        {/* Value Tag */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-spruce-light dark:bg-[#14261E] border border-spruce/30 text-xs font-semibold text-spruce dark:text-[#8BBB93] shadow-2xs">
          <ShieldCheck className="w-4 h-4" />
          <span>Universal registry · Zero-leak address privacy</span>
        </div>

        {/* Hero Title & Subheading */}
        <div className="space-y-4 max-w-3xl mx-auto">
          <h1 className="text-4xl sm:text-6xl font-serif font-bold text-ink tracking-tight leading-[1.08]">
            One link for everything you want.{' '}
            <span className="text-caramel font-serif italic">Your home address stays 100% private.</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-muted font-sans font-normal max-w-2xl mx-auto leading-relaxed">
            Create a universal wishlist with items from any shop in the world. Friends can reserve gifts without
            double-buying, and we protect your privacy with per-request delivery approvals. No address stalking.
            No corporate store lock-in.
          </p>
        </div>

        {/* CTA Area */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/login"
            className="w-full sm:w-auto posh-button-primary inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-semibold cursor-pointer shadow-xs min-h-[46px] text-base"
          >
            <span>Create Your Free Wishlink</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/demo"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 paper-tag border border-parchment hover:border-caramel/50 text-ink hover:bg-parchment-light/60 dark:hover:bg-[#162920] px-5 py-3.5 rounded-2xl text-sm font-semibold transition-all cursor-pointer min-h-[46px] shadow-2xs active:scale-98"
          >
            <span>Explore Interactive Demo</span>
          </Link>
          <a
            href="#how-it-works"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 text-slate-muted hover:text-ink px-4 py-3.5 text-xs font-semibold transition-colors"
          >
            <span>How It Works ↓</span>
          </a>
        </div>

        <p className="text-[11px] text-slate-muted font-medium">
          Free forever · No app download required · Setup in under 60 seconds
        </p>

        {/* Visual Live Wishlist Preview (Self-Explanatory Showcase) */}
        <div className="pt-6 sm:pt-10 max-w-4xl mx-auto text-left">
          <div className="paper-tag rounded-3xl border border-parchment shadow-md overflow-hidden transition-all">
            {/* Browser / Registry Header Chrome */}
            <div className="border-b border-parchment px-4 sm:px-6 py-3.5 bg-parchment-light/60 dark:bg-[#14251D] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <div className="px-3 py-1 rounded-full bg-white dark:bg-[#0E1A15] border border-parchment text-[11px] font-mono text-slate-muted flex items-center gap-1.5">
                  <Lock className="w-3 h-3 text-spruce dark:text-[#8BBB93]" />
                  <span className="text-ink font-semibold">wishlink.me/elena</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-spruce-light dark:bg-[#14261E] text-spruce dark:text-[#8BBB93] border border-spruce/30">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Zero-Address Leak Active</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-parchment-light dark:bg-[#162920] text-mocha dark:text-[#EAD9C4] border border-parchment">
                  <span>3 of 6 Wishes Reserved</span>
                </span>
              </div>
            </div>

            {/* Profile Intro Inside Preview */}
            <div className="p-5 sm:p-7 border-b border-parchment bg-white dark:bg-[#14251D] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-mocha text-cotton flex items-center justify-center font-serif font-bold text-lg shadow-xs border border-caramel/30 shrink-0">
                  EV
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif font-bold text-base sm:text-lg text-ink">
                      Elena&apos;s Birthday & Apartment Registry
                    </h3>
                    <Sparkles className="w-3.5 h-3.5 text-caramel" />
                  </div>
                  <p className="text-xs text-slate-muted">
                    Curating gifts for my new flat. Choose anything below and Wishlink keeps our addresses confidential!
                  </p>
                </div>
              </div>
            </div>

            {/* 3 Real Curated Sample Cards (Exemplifying the Design System Palettes) */}
            <div className="p-5 sm:p-7 bg-cotton dark:bg-[#0E1A15] grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Item 1: Forest / Earth Palette 03 */}
              <div className="paper-tag rounded-2xl p-4 flex flex-col justify-between space-y-3 border border-parchment hover:border-[#7E8C69] transition-all shadow-2xs">
                <div className="space-y-2.5">
                  <div className="aspect-4/3 rounded-xl overflow-hidden relative border border-parchment bg-parchment-light">
                    <Image
                      src="https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&q=80&w=600"
                      alt="Ceramic Kettle"
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F4F0E5] dark:bg-[#162720] text-[#1D3B2F] dark:text-[#A9B896] border border-[#C7B48A]/50 shadow-2xs flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#7E8C69]" />
                      Home & Living
                    </span>
                  </div>

                  <div>
                    <h4 className="font-serif font-bold text-sm text-ink line-clamp-1">
                      Matte Ceramic Pour-Over Kettle
                    </h4>
                    <p className="text-xs font-mono font-semibold text-caramel pt-0.5">
                      $74.00 · atelier-ceramics.com
                    </p>
                  </div>
                </div>

                <div className="pt-1">
                  <span className="posh-button-primary w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs cursor-default">
                    <Gift className="w-3.5 h-3.5" />
                    <span>Reserve Gift</span>
                  </span>
                </div>
              </div>

              {/* Item 2: Coral / Sunset Palette 01 (Reserved state - demonstrates duplicate prevention) */}
              <div className="paper-tag rounded-2xl p-4 flex flex-col justify-between space-y-3 border border-dashed border-parchment opacity-85 shadow-2xs">
                <div className="space-y-2.5">
                  <div className="aspect-4/3 rounded-xl overflow-hidden relative border border-parchment bg-parchment-light">
                    <Image
                      src="https://images.unsplash.com/photo-1587496679742-bad502958fbf?auto=format&fit=crop&q=80&w=600"
                      alt="Artisan Honey Trio"
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF0BD]/90 dark:bg-[#3D221A] text-[#8C3A27] dark:text-[#FFAE9C] border border-[#FFD7A6] shadow-2xs flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF9A86]" />
                      Lifestyle & Food
                    </span>
                    <div className="absolute inset-0 bg-ink/40 backdrop-blur-2xs flex items-center justify-center">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white text-ink uppercase tracking-wider flex items-center gap-1 shadow-xs">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Reserved
                      </span>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-serif font-bold text-sm text-ink line-clamp-1">
                      Artisan Wildflower Honey Trio
                    </h4>
                    <p className="text-xs font-mono font-semibold text-slate-muted pt-0.5">
                      $38.00 · honeyhouse.co
                    </p>
                  </div>
                </div>

                <div className="pt-1">
                  <div className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-parchment-light/80 dark:bg-[#162920] text-slate-muted text-center cursor-default">
                    Claimed by Sarah M.
                  </div>
                </div>
              </div>

              {/* Item 3: Deep Teal / Emerald Palette 04 */}
              <div className="paper-tag rounded-2xl p-4 flex flex-col justify-between space-y-3 border border-parchment hover:border-[#29835F] transition-all shadow-2xs">
                <div className="space-y-2.5">
                  <div className="aspect-4/3 rounded-xl overflow-hidden relative border border-parchment bg-parchment-light">
                    <Image
                      src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=600"
                      alt="Headphones"
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E8F5F1] dark:bg-[#0E2526] text-[#0A4740] dark:text-[#8BBB93] border border-[#8BBB93]/40 shadow-2xs flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#29835F]" />
                      Tech & Audio
                    </span>
                  </div>

                  <div>
                    <h4 className="font-serif font-bold text-sm text-ink line-clamp-1">
                      Wireless Studio Headphones
                    </h4>
                    <p className="text-xs font-mono font-semibold text-caramel pt-0.5">
                      $199.00 · store.apple.com
                    </p>
                  </div>
                </div>

                <div className="pt-1">
                  <span className="posh-button-primary w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs cursor-default">
                    <Gift className="w-3.5 h-3.5" />
                    <span>Reserve Gift</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Callout Explaining the Core Magic */}
            <div className="p-4 px-5 bg-parchment-light/50 dark:bg-[#162920] border-t border-parchment flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-muted">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-spruce dark:text-[#8BBB93] shrink-0" />
                <span>
                  <strong>How the private delivery works:</strong> When a friend reserves a gift, you approve which shipping destination to unlock. Your real home address is never visible publicly.
                </span>
              </div>
              <Link
                href="/login"
                className="text-caramel hover:text-mocha font-semibold shrink-0 inline-flex items-center gap-1"
              >
                <span>Try it now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section id="how-it-works" className="py-16 sm:py-24 border-t border-parchment/60 bg-parchment-light/30 dark:bg-[#14251D]/40 scroll-mt-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="text-center space-y-2 max-w-lg mx-auto">
            <h2 className="text-xs font-bold text-caramel uppercase tracking-widest font-mono">
              The Gifting Workflow
            </h2>
            <p className="text-2xl sm:text-3xl font-serif font-bold text-ink">
              Three simple steps to mindful gifting.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {howItWorks.map((item) => (
              <div
                key={item.step}
                className="paper-tag rounded-3xl p-6 sm:p-7 space-y-4 border border-parchment transition-all hover:border-caramel/40 hover:-translate-y-0.5 md-elevation-1 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-serif font-bold text-3xl text-caramel/40">
                      {item.step}
                    </span>
                    <span className="text-[10px] font-semibold text-caramel bg-caramel-light dark:bg-[#192C21] px-2.5 py-1 rounded-full border border-caramel/30">
                      {item.highlight}
                    </span>
                  </div>
                  <h3 className="font-serif font-bold text-lg text-ink">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-muted leading-relaxed font-sans">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Store Compatibility Strip */}
      <section className="py-12 border-t border-parchment/60 bg-cotton">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6 text-center">
          <p className="text-xs font-bold text-slate-muted uppercase tracking-wider font-mono">
            Works with any online store worldwide
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {supportedStores.map((store) => (
              <div
                key={store.name}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full paper-tag border border-parchment shadow-2xs text-xs font-semibold text-ink hover:border-caramel/50 transition-all"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-caramel" />
                <span>{store.name}</span>
                <span className="text-[10px] text-slate-muted font-normal">({store.category})</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Comparison Section (Why Wishlink vs Old Registries) */}
      <section className="py-16 sm:py-24 border-t border-parchment/60 bg-parchment-light/30 dark:bg-[#14251D]/40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <h2 className="text-xs font-bold text-caramel uppercase tracking-widest font-mono">
              Comparison
            </h2>
            <p className="text-2xl sm:text-3xl font-serif font-bold text-ink">
              Why traditional registries fail modern privacy.
            </p>
          </div>

          <div className="paper-tag rounded-3xl border border-parchment shadow-xs overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 border-b border-parchment bg-parchment-light/60 dark:bg-[#14251D] text-xs font-semibold text-slate-muted p-4">
              <div>Feature</div>
              <div className="text-rose-600 dark:text-rose-400">Traditional Registries (Amazon, Zola)</div>
              <div className="text-spruce dark:text-[#8BBB93]">Wishlink Guarantee</div>
            </div>

            <div className="divide-y divide-parchment">
              {comparisonRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-3 p-4 sm:p-5 gap-2 text-xs">
                  <div className="font-semibold text-ink font-serif text-sm">
                    {row.feature}
                  </div>
                  <div className="text-slate-muted flex items-start gap-1.5">
                    <X className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span>{row.traditional}</span>
                  </div>
                  <div className="text-ink flex items-start gap-1.5 font-medium">
                    <Check className="w-4 h-4 text-spruce dark:text-[#8BBB93] shrink-0 mt-0.5" />
                    <span>{row.wishlink}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="py-16 sm:py-24 border-t border-parchment/60 bg-cotton">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-caramel font-mono uppercase tracking-widest">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Questions & Answers</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-ink">
              Everything you need to know
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                className="paper-tag rounded-2xl p-5 sm:p-6 border border-parchment space-y-2 md-elevation-1"
              >
                <h3 className="font-serif font-bold text-base text-ink leading-snug">
                  {faq.question}
                </h3>
                <p className="text-xs text-slate-muted leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final Callout Banner */}
      <section className="py-16 px-4">
        <div className="max-w-3xl mx-auto paper-tag rounded-3xl p-8 sm:p-12 text-center space-y-6 relative overflow-hidden border border-parchment shadow-sm">
          <div className="space-y-2 relative z-10">
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ink">
              Ready to start your private wishlist?
            </h2>
            <p className="text-sm text-slate-muted max-w-md mx-auto">
              Claim your unique handle in seconds. Add products from anywhere on the web with complete privacy.
            </p>
          </div>

          <div className="pt-2 relative z-10 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/login"
              className="w-full sm:w-auto posh-button-primary inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-semibold cursor-pointer shadow-xs min-h-[46px]"
            >
              <span>Claim Your Wishlink Now</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-parchment py-10 text-xs text-slate-muted bg-cotton dark:bg-[#0A1410]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4 text-ribbon" />
            <span className="font-serif font-bold text-ink">Wishlink</span>
            <span>— The privacy-first universal registry</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link href="/about" className="hover:text-ink transition-colors">About</Link>
            <Link href="/demo" className="hover:text-ink transition-colors">Sandbox Demo</Link>
            <Link href="/privacy" className="hover:text-ink transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-ink transition-colors">Terms of Service</Link>
            <a href="mailto:support@wishlink.me" className="hover:text-ink transition-colors">Contact Support</a>
            <Link href="/login" className="hover:text-ink transition-colors">Sign In</Link>
          </div>
        </div>
      </footer>
    </main>
  )
}
