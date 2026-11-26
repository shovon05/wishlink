'use client'

import { useState } from 'react'
import {
  Link2,
  Lock,
  ShieldCheck,
  Gift,
  CheckCircle2,
  MapPin,
  EyeOff,
  Check,
  ArrowRight,
  RotateCcw,
} from 'lucide-react'
import Link from 'next/link'

interface SampleProduct {
  id: string
  store: string
  url: string
  title: string
  price: string
  category: string
  dotHex: string
  badgeClasses: string
}

const SAMPLE_PRODUCTS: SampleProduct[] = [
  {
    id: 'kettle',
    store: 'Kyoto Kiln',
    url: 'kyotokiln.jp/matte-kettle',
    title: 'Stoneware Pour-Over Kettle (Matte Charcoal)',
    price: '$78.00 USD',
    category: 'Home & Living',
    dotHex: '#A0C382',
    badgeClasses: 'bg-[#EEF5E7] dark:bg-[#1C2F23] text-[#233C4B] dark:text-[#B4D498] border-[#A0C382]/60',
  },
  {
    id: 'headphones',
    store: 'Thomann Audio',
    url: 'thomann.de/studio-open-back',
    title: 'Open-Back Reference Studio Headphones',
    price: '€165.00 EUR',
    category: 'Tech & Equipment',
    dotHex: '#5F9B8C',
    badgeClasses: 'bg-[#E8F3F0] dark:bg-[#173134] text-[#233C4B] dark:text-[#84C2B3] border-[#5F9B8C]/50',
  },
  {
    id: 'tea',
    store: 'Sylhet Estates',
    url: 'sylhetteas.com/reserve-tin',
    title: 'First-Flush Loose Leaf Reserve Set',
    price: '৳ 2,200 BDT',
    category: 'Lifestyle & Gifts',
    dotHex: '#FF7D2D',
    badgeClasses: 'bg-[#FFF1E6] dark:bg-[#352116] text-[#B84204] dark:text-[#FFA268] border-[#FF7D2D]/40',
  },
]

const WORKFLOW_STEPS = [
  { id: 1, label: '1. Save any link', short: 'Collect' },
  { id: 2, label: '2. Friend reserves', short: 'Lock gift' },
  { id: 3, label: '3. Approve delivery', short: 'Private ship' },
] as const

export default function InteractiveFlowShowcase() {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [selectedSampleId, setSelectedSampleId] = useState<string>('kettle')
  const [reserved, setReserved] = useState<boolean>(false)
  const [isAnonymousGifter, setIsAnonymousGifter] = useState<boolean>(true)
  const [approvedDestination, setApprovedDestination] = useState<'none' | 'home' | 'studio'>('none')
  const [surpriseModePreview, setSurpriseModePreview] = useState<boolean>(false)

  const activeItem =
    SAMPLE_PRODUCTS.find((p) => p.id === selectedSampleId) || SAMPLE_PRODUCTS[0]

  const resetSimulation = () => {
    setStep(1)
    setReserved(false)
    setApprovedDestination('none')
    setSurpriseModePreview(false)
  }

  return (
    <div className="paper-tag rounded-3xl border border-parchment md-elevation-2 overflow-hidden text-left">
      {/* Top Browser Frame & Stepper */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-parchment bg-parchment-light/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF7D2D]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FAC846]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#5F9B8C]" />
          </div>
          <div className="px-3 py-1 rounded-full bg-surface-paper border border-parchment text-[11px] font-mono text-ink flex items-center gap-1.5 truncate">
            <Lock className="w-3 h-3 text-spruce shrink-0" />
            <span className="truncate">wishlink.me/your-handle</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {WORKFLOW_STEPS.map((s) => {
            const isCurrent = step === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer shrink-0 border ${
                  isCurrent
                    ? 'bg-mocha text-cotton border-mocha shadow-2xs'
                    : 'bg-surface-paper text-slate-muted hover:text-ink border-parchment'
                }`}
              >
                {s.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Main Interactive Split Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-parchment bg-cotton">
        {/* Left Control Column — Explains & drives the state */}
        <div className="lg:col-span-6 p-5 sm:p-7 space-y-5 flex flex-col justify-between">
          {step === 1 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF8DF] dark:bg-[#2B2718] border border-[#FAC846]/60 text-[11px] font-semibold text-[#233C4B] dark:text-[#FAC846]">
                <span>Step 1 of 3</span>
                <span>/</span>
                <span>Collect from any online store</span>
              </div>

              <h3 className="text-xl font-serif font-bold text-ink leading-snug">
                Paste links across currencies and boutiques into one list
              </h3>
              <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
                Pick a store preset below to see how a link becomes a clean gift card with automatic currency and category tagging.
              </p>

              <div className="space-y-2 pt-1">
                {SAMPLE_PRODUCTS.map((product) => {
                  const selected = product.id === activeItem.id
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => {
                        setSelectedSampleId(product.id)
                        setReserved(false)
                        setApprovedDestination('none')
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-surface-paper border-[#5F9B8C] ring-1 ring-[#5F9B8C]/40 shadow-xs'
                          : 'bg-surface-paper/60 border-parchment hover:border-[#5F9B8C]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Link2 className="w-4 h-4 text-caramel shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink truncate">{product.store}</p>
                          <p className="text-[11px] font-mono text-slate-muted truncate">{product.url}</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono font-semibold text-ink shrink-0">
                        {product.price}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFF1E6] dark:bg-[#352116] border border-[#FF7D2D]/45 text-[11px] font-semibold text-[#B84204] dark:text-[#FFA268]">
                <span>Step 2 of 3</span>
                <span>/</span>
                <span>Friends lock gifts without signing up</span>
              </div>

              <h3 className="text-xl font-serif font-bold text-ink leading-snug">
                One tap marks the item reserved so nobody double-buys
              </h3>
              <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
                Friends do not create accounts or install an app. They choose whether to sign their note or reserve anonymously, and receive a private encrypted ticket link.
              </p>

              <div className="p-3.5 rounded-2xl bg-surface-paper border border-parchment space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">Reservation visibility</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsAnonymousGifter(true)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                        isAnonymousGifter
                          ? 'bg-mocha text-cotton border-mocha'
                          : 'bg-parchment-light text-slate-muted border-parchment'
                      }`}
                    >
                      Anonymous
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAnonymousGifter(false)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                        !isAnonymousGifter
                          ? 'bg-mocha text-cotton border-mocha'
                          : 'bg-parchment-light text-slate-muted border-parchment'
                      }`}
                    >
                      Include note
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setReserved(true)
                    setStep(3)
                  }}
                  className="posh-button-rose w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer min-h-[42px]"
                >
                  <Gift className="w-4 h-4" />
                  <span>{reserved ? 'Reserved — View step 3 delivery approval' : 'Simulate reserving this item'}</span>
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-spruce-light border border-spruce/35 text-[11px] font-semibold text-spruce">
                <span>Step 3 of 3</span>
                <span>/</span>
                <span>You control every shipping address</span>
              </div>

              <h3 className="text-xl font-serif font-bold text-ink leading-snug">
                Approve delivery per request—never on your public link
              </h3>
              <p className="text-xs sm:text-sm text-slate-muted leading-relaxed">
                Your address stays out of public pages and HTML. Approve one saved destination for this reservation, revoke it anytime, or turn on Surprise Mode to keep the item hidden.
              </p>

              <div className="p-3.5 rounded-2xl bg-surface-paper border border-parchment space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">Choose delivery destination</span>
                  <button
                    type="button"
                    onClick={() => setSurpriseModePreview(!surpriseModePreview)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                      surpriseModePreview
                        ? 'bg-[#FFF8DF] dark:bg-[#2B2718] border-[#FAC846] text-[#233C4B] dark:text-[#FAC846]'
                        : 'bg-parchment-light border-parchment text-slate-muted hover:text-ink'
                    }`}
                  >
                    <EyeOff className="w-3 h-3" />
                    <span>{surpriseModePreview ? 'Surprise Mode: On' : 'Surprise Mode: Off'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReserved(true)
                      setApprovedDestination('home')
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      approvedDestination === 'home'
                        ? 'bg-spruce-light text-spruce border-spruce/50'
                        : 'bg-parchment-light text-ink border-parchment hover:border-[#5F9B8C]'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Approve Home</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReserved(true)
                      setApprovedDestination('studio')
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      approvedDestination === 'studio'
                        ? 'bg-spruce-light text-spruce border-spruce/50'
                        : 'bg-parchment-light text-ink border-parchment hover:border-[#5F9B8C]'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Approve Office</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step navigation footer */}
          <div className="flex items-center justify-between pt-4 border-t border-parchment text-xs">
            <button
              type="button"
              onClick={resetSimulation}
              className="inline-flex items-center gap-1.5 text-slate-muted hover:text-ink font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset walkthrough</span>
            </button>

            <button
              type="button"
              onClick={() => setStep(step === 3 ? 1 : ((step + 1) as 1 | 2 | 3))}
              className="inline-flex items-center gap-1.5 font-semibold text-caramel hover:text-ink transition-colors cursor-pointer"
            >
              <span>{step === 3 ? 'Replay from step 1' : `Continue to step ${step + 1}`}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Live Output Column — Shows Public Card vs Private Ticket */}
        <div className="lg:col-span-6 p-5 sm:p-7 flex flex-col justify-between gap-4 bg-surface-paper/60">
          {/* Card 1: What visitors see on your public link */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-muted">
              <span>PUBLIC VIEW (FRIEND BROWSER)</span>
              <span className="inline-flex items-center gap-1 text-spruce font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                No address exposed
              </span>
            </div>

            <div
              className={`paper-tag rounded-2xl p-4 sm:p-5 border transition-all space-y-3.5 ${
                reserved ? 'border-dashed border-parchment opacity-90' : 'border-parchment'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${activeItem.badgeClasses}`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: activeItem.dotHex }}
                  />
                  <span>{activeItem.category}</span>
                </span>

                {reserved && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold badge-sun">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Locked for shipping</span>
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <h4 className="font-serif font-bold text-base text-ink leading-snug">
                  {surpriseModePreview && reserved
                    ? 'Mystery Wish (Concealed by Surprise Mode)'
                    : activeItem.title}
                </h4>
                <p className="text-xs font-mono text-slate-muted">
                  {activeItem.price} &middot; {activeItem.store}
                </p>
              </div>

              <div className="pt-1 flex items-center justify-between gap-3">
                {reserved ? (
                  <span className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold bg-parchment-light text-slate-muted text-center border border-parchment">
                    Claimed &mdash; duplicate purchases blocked
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setReserved(true)
                      setStep(2)
                    }}
                    className="posh-button-primary w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5 text-[#FAC846]" />
                    <span>Reserve This Gift</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Card 2: Private Owner / Gifter Ticket State */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-muted">
              <span>PRIVATE ADDRESS TICKET STATUS</span>
              <span>{approvedDestination === 'none' ? 'LOCKED BY DEFAULT' : 'ONE-TIME UNLOCK'}</span>
            </div>

            <div className="rounded-2xl p-4 border border-parchment bg-parchment-light/70 space-y-2">
              {approvedDestination === 'none' ? (
                <div className="flex items-start gap-2.5 text-xs text-slate-muted">
                  <Lock className="w-4 h-4 text-caramel shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-ink">
                      {reserved
                        ? `Request from ${isAnonymousGifter ? 'Anonymous gifter' : '"Happy housewarming! — Sam"'} awaiting approval`
                        : 'Address hidden until an item is reserved and approved'}
                    </p>
                    <p className="leading-relaxed">
                      Public visitors only ever see the wishlist items. Your street address is stored behind database row-level security and two-factor assurance.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 text-xs">
                  <Check className="w-4 h-4 text-spruce shrink-0 mt-0.5 stroke-[2.5]" />
                  <div className="space-y-1">
                    <p className="font-semibold text-spruce">
                      Approved destination unlocked on gifter&apos;s private ticket
                    </p>
                    <p className="text-ink font-mono text-[11px] bg-surface-paper px-2.5 py-1.5 rounded-lg border border-parchment">
                      {approvedDestination === 'home'
                        ? 'Destination: Home Apartment (Protected until completion or revoke)'
                        : 'Destination: Studio Office Desk (Protected until completion or revoke)'}
                    </p>
                  </div>
                </div>
              )}

              <div className="pt-1 flex justify-end">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-caramel hover:text-ink transition-colors"
                >
                  <span>Build your real list in 60 seconds</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
