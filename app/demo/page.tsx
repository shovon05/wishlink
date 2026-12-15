'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import ThemeToggle from '@/components/ThemeToggle'
import { getCategoryTheme } from '@/lib/category-theme'
import {
  ShieldCheck,
  Gift,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  X,
  Copy,
  Check,
  Sparkles,
  Layers,
  ArrowLeft,
} from 'lucide-react'

interface DemoItem {
  id: string
  title: string
  price: string
  currency: string
  category: string
  paletteName: string
  imageUrl: string
  productUrl: string
  status: 'available' | 'reserved'
}

const INITIAL_DEMO_ITEMS: DemoItem[] = [
  {
    id: 'demo-1',
    title: 'Artisanal Pour-Over Chemex & Reserve Coffee',
    price: '$68.00',
    currency: 'USD',
    category: 'Lifestyle & Food',
    paletteName: 'Palette 01 · Crusta Tangerine',
    imageUrl: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&q=80&w=800',
    productUrl: 'https://shop.ceramiclab.com/artisan-kettle',
    status: 'available',
  },
  {
    id: 'demo-2',
    title: 'Botanical Silk Sleep Mask & Rose Hydrating Mist',
    price: '$85.00',
    currency: 'USD',
    category: 'Beauty & Skincare',
    paletteName: 'Palette 02 · Bright Sun',
    imageUrl: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&q=80&w=800',
    productUrl: 'https://apothecary.co/silk-mask-set',
    status: 'available',
  },
  {
    id: 'demo-3',
    title: 'Enamelled Cast Iron Dutch Oven & Linen Apron',
    price: '$175.00',
    currency: 'USD',
    category: 'Kitchenware & Dining',
    paletteName: 'Palette 03 · Olivine Sage',
    imageUrl: 'https://images.unsplash.com/photo-1590794056226-79ef3a8147e1?auto=format&fit=crop&q=80&w=800',
    productUrl: 'https://linencompany.com/dutch-oven',
    status: 'available',
  },
  {
    id: 'demo-4',
    title: 'Spatial Studio Wireless Reference Headphones',
    price: '$249.00',
    currency: 'USD',
    category: 'Audio & Tech',
    paletteName: 'Palette 04 · Patina Teal',
    imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=800',
    productUrl: 'https://soundcraft.fm/wireless-studio-phones',
    status: 'reserved',
  },
]

export default function DemoProfilePage() {
  const [items, setItems] = useState<DemoItem[]>(INITIAL_DEMO_ITEMS)
  const [selectedFilter, setSelectedFilter] = useState<string>('all')
  const [activeModalItem, setActiveModalItem] = useState<DemoItem | null>(null)
  const [isAnonymous, setIsAnonymous] = useState(true)
  const [contactNote, setContactNote] = useState('')
  const [reservedSuccess, setReservedSuccess] = useState(false)
  const [simulatedToken, setSimulatedToken] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  const availableCount = items.filter((i) => i.status === 'available').length

  useEffect(() => {
    if (!activeModalItem) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModalItem(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeModalItem])

  const filteredItems = items.filter((item) => {
    if (selectedFilter === 'all') return true
    return item.category === selectedFilter
  })

  const handleOpenReserve = (item: DemoItem) => {
    setActiveModalItem(item)
    setReservedSuccess(false)
    setSimulatedToken('')
    setCopiedLink(false)
  }

  const handleConfirmReservation = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeModalItem) return

    setItems((prev) =>
      prev.map((i) => (i.id === activeModalItem.id ? { ...i, status: 'reserved' } : i))
    )
    const token = 'sandbox_token_' + Math.random().toString(36).substring(2, 10)
    setSimulatedToken(token)
    setReservedSuccess(true)
  }

  const handleCopyDemoLink = async () => {
    const demoUrl = `https://wishlink.me/reservations/demo#token=${simulatedToken}`
    try {
      await navigator.clipboard.writeText(demoUrl)
    } catch {
      // Clipboard fallback in restricted preview contexts
    }
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
  }

  return (
    <main className="min-h-screen bg-cotton pb-20 selection:bg-blush/40 selection:text-ink transition-colors">
      {/* Sandbox Disclaimer Banner */}
      <div className="bg-[#233C4B] text-[#F6F8F7] py-2.5 px-4 text-xs border-b border-[#5F9B8C]/30">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-left">
            <span className="badge-sun text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider shrink-0">
              Sandbox Environment
            </span>
            <span className="leading-snug text-[#DDE6E8]">
              Interactive Design System Sandbox with sample data. No real customer data or live credentials are used.
            </span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#FAC846] hover:text-white underline underline-offset-2 shrink-0"
          >
            <span>Create Production Registry</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
        {/* Navigation & Theme Switcher Bar */}
        <div className="flex items-center justify-between pb-6">
          <Link
            href="/?home=1"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-1.5 rounded-full hover:bg-parchment-light border border-transparent hover:border-parchment"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>Return to Wishlink</span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-muted hidden sm:inline">
              Appearance:
            </span>
            <ThemeToggle />
          </div>
        </div>

        {/* Profile Registry Header */}
        <header className="paper-tag rounded-3xl p-6 sm:p-8 mb-8 text-center sm:text-left flex flex-col sm:flex-row items-center sm:items-start gap-6 relative overflow-hidden border border-parchment shadow-xs">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-parchment-light border border-parchment shrink-0 shadow-xs">
            <Image
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=400"
              alt="Maya Chen"
              width={112}
              height={112}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-caramel-light text-caramel border border-caramel/30 mb-1">
                  <Sparkles className="w-3 h-3 text-caramel" />
                  <span>Interactive Sample Profile</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-ink tracking-tight">
                  Maya Chen&apos;s Registry
                </h1>
                <p className="text-sm text-slate-muted mt-0.5">@maya &middot; Housewarming &amp; Celebration</p>
              </div>

              <Link
                href="/login"
                className="posh-button-primary px-4 py-2 rounded-xl text-xs font-semibold active:scale-98 cursor-pointer self-center sm:self-auto min-h-[38px] flex items-center gap-1.5"
              >
                <span>Launch Your Registry</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs text-slate-muted">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-parchment-light border border-parchment text-ink font-semibold">
                <Gift className="w-3.5 h-3.5 text-ribbon" />
                {availableCount} {availableCount === 1 ? 'wish available' : 'wishes available'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-spruce-light border border-spruce/30 text-spruce font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Per-request delivery address protection
              </span>
            </div>
          </div>
        </header>

        {/* Category Palette Theming Guide Bar */}
        <div className="paper-tag rounded-2xl p-4 mb-6 border border-parchment space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-serif font-bold text-ink flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-caramel" />
              <span>Category Design System &amp; Reference Palettes</span>
            </span>
            <span className="text-[11px] text-slate-muted font-mono">
              All 4 palettes adapt to Day and Night mode
            </span>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pt-1">
            <button
              type="button"
              onClick={() => setSelectedFilter('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border shrink-0 ${
                selectedFilter === 'all'
                  ? 'bg-mocha text-cotton border-mocha shadow-2xs'
                  : 'bg-surface-paper text-slate-muted hover:text-ink border-parchment'
              }`}
            >
              All 4 Palettes ({items.length})
            </button>

            {INITIAL_DEMO_ITEMS.map((item) => {
              const theme = getCategoryTheme(item.category)
              const isSelected = selectedFilter === item.category
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => setSelectedFilter(isSelected ? 'all' : item.category)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-all cursor-pointer border shrink-0 ${
                    isSelected
                      ? `${theme.badgeClass} ring-2 ring-caramel/40 font-semibold shadow-2xs`
                      : 'bg-surface-paper text-slate-muted hover:text-ink border-parchment'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${theme.dotClass}`} />
                  <span>{item.category}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Registry Items Grid */}
        <section aria-labelledby="registry-heading">
          <div className="flex items-center justify-between mb-5 px-1">
            <h2 id="registry-heading" className="text-lg font-serif font-bold text-ink flex items-center gap-2">
              <span>Catalog Showcase</span>
              <span className="text-xs text-slate-muted font-normal font-sans">
                ({filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'})
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-5">
            {filteredItems.map((item) => {
              const isReserved = item.status === 'reserved'
              const categoryTheme = getCategoryTheme(item.category)

              return (
                <div
                  key={item.id}
                  className={`paper-tag rounded-3xl overflow-hidden flex flex-col border border-parchment md-elevation-1 transition-all ${
                    isReserved
                      ? 'opacity-75 grayscale-[25%] border-dashed'
                      : `${categoryTheme.borderAccentClass} hover:md-elevation-2`
                  }`}
                >
                  {/* Item Image */}
                  <div className="relative aspect-video w-full bg-parchment-light overflow-hidden">
                    <Image
                      src={item.imageUrl}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 50vw"
                      className="object-cover transition-transform duration-500 hover:scale-105"
                    />

                    {/* Category & Status Badges */}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold shadow-xs backdrop-blur-xs border ${categoryTheme.badgeClass}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${categoryTheme.dotClass}`} />
                        <span>{item.category}</span>
                      </span>

                      <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-surface-paper/95 text-slate-muted border border-parchment shadow-xs">
                        {item.paletteName}
                      </span>

                      {isReserved && (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold badge-sun shadow-xs flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Reserved in Sandbox</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Item Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      <h3 className="font-serif font-bold text-base text-ink line-clamp-2">
                        {item.title}
                      </h3>
                      <div className="flex items-center justify-between text-xs pt-0.5">
                        <span className="font-mono font-semibold text-caramel">{item.price}</span>
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-slate-muted hover:text-ink transition-colors"
                        >
                          <span>Store Link</span>
                          <ExternalLink className="w-3 h-3 text-caramel" />
                        </a>
                      </div>
                    </div>

                    <div>
                      {isReserved ? (
                        <button
                          disabled
                          type="button"
                          className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-parchment-light text-slate-muted cursor-not-allowed text-center"
                        >
                          Claimed in Sandbox
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenReserve(item)}
                          className="w-full posh-button-rose inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>Test Gift Reservation</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* Reservation Simulation Modal */}
      {activeModalItem && (
        <div
          className="fixed inset-0 z-50 bg-ink/60 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overscroll-contain"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModalItem(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="demo-modal-heading"
            className="paper-tag rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 border border-parchment shadow-xl relative transition-all"
          >
            <button
              type="button"
              onClick={() => setActiveModalItem(null)}
              className="absolute top-5 right-5 text-slate-muted hover:text-ink cursor-pointer p-1 rounded-lg hover:bg-parchment-light"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            {!reservedSuccess ? (
              <form onSubmit={handleConfirmReservation} className="space-y-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-caramel bg-caramel-light border border-caramel/30 px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-block">
                    Sandbox Interactive Reservation
                  </span>
                  <h3 id="demo-modal-heading" className="text-xl font-serif font-bold text-ink">
                    Reserve &ldquo;{activeModalItem.title}&rdquo;
                  </h3>
                  <p className="text-xs text-slate-muted leading-relaxed">
                    Reserving locks this gift so nobody else buys a duplicate. You will receive a private tracking link where Maya can securely disclose her shipping address.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-parchment-light border border-parchment space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">Item Price:</span>
                    <span className="tabular-nums font-semibold text-ink">{activeModalItem.price}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-muted">
                    <ShieldCheck className="w-4 h-4 text-spruce shrink-0" />
                    <span>Address will only be visible via your private token ticket.</span>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-ink">Gifter Identity</label>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setIsAnonymous(true)}
                        className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                          isAnonymous ? 'bg-mocha text-cotton' : 'bg-parchment-light text-slate-muted'
                        }`}
                      >
                        Anonymous
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsAnonymous(false)}
                        className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                          !isAnonymous ? 'bg-mocha text-cotton' : 'bg-parchment-light text-slate-muted'
                        }`}
                      >
                        Include Name
                      </button>
                    </div>
                  </div>

                  {!isAnonymous && (
                    <input
                      type="text"
                      placeholder="Your name or note (e.g., Alex & Sam)"
                      value={contactNote}
                      onChange={(e) => setContactNote(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-parchment rounded-xl text-xs bg-surface-paper text-ink focus:outline-none focus:border-caramel"
                    />
                  )}
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    type="submit"
                    className="posh-button-rose flex-1 py-3 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Confirm Sandbox Reservation
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModalItem(null)}
                    className="px-4 py-3 border border-parchment rounded-xl text-xs font-semibold text-slate-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center py-2 space-y-4">
                <div className="w-12 h-12 bg-spruce-light text-spruce rounded-2xl flex items-center justify-center mx-auto border border-spruce/30">
                  <CheckCircle2 className="w-6 h-6" />
                </div>

                <div className="space-y-1">
                  <h3 id="demo-modal-heading" className="text-xl font-serif font-bold text-ink">
                    Gift Reserved in Sandbox!
                  </h3>
                  <p className="text-xs text-slate-muted max-w-sm mx-auto leading-relaxed">
                    Maya is simulated as notified. In production usage, your private tracker link uses a cryptographically secure token hash to unlock her address once approved.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-parchment-light border border-parchment text-left space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">Simulated Tracker URL:</span>
                    <button
                      type="button"
                      onClick={handleCopyDemoLink}
                      className="inline-flex items-center gap-1 text-[11px] text-caramel hover:text-ink cursor-pointer font-semibold"
                    >
                      {copiedLink ? <Check className="w-3 h-3 text-spruce" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="font-mono text-[11px] text-slate-muted truncate bg-surface-paper px-2.5 py-1.5 rounded-lg border border-parchment">
                    https://wishlink.me/reservations/demo#token={simulatedToken}
                  </div>
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModalItem(null)}
                    className="posh-button-primary w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Done Exploring Sandbox
                  </button>
                  <Link
                    href="/login"
                    className="w-full py-2.5 rounded-xl text-xs font-semibold text-caramel hover:text-ink transition-colors text-center"
                  >
                    Ready to create your own production registry →
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
