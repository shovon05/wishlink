import Link from 'next/link'
import ThemeToggle from '@/components/ThemeToggle'
import { ArrowLeft, CheckCircle2, FileText, AlertTriangle, Scale } from 'lucide-react'

export const metadata = {
  title: 'Terms of Service',
  description: 'Terms and conditions for using the Wishlink registry platform.',
}

export default function TermsOfServicePage() {
  return (
    <main className="min-h-screen bg-cotton py-12 px-4 sm:px-6 selection:bg-blush/40 selection:text-ink transition-colors">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between pb-2">
          <Link
            href="/?home=1"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted hover:text-ink transition-colors px-3 py-1.5 rounded-full hover:bg-parchment-light border border-transparent hover:border-parchment"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Wishlink</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-parchment-light text-ink text-xs font-semibold border border-parchment">
            <Scale className="w-3.5 h-3.5 text-ribbon" aria-hidden="true" />
            <span>Usage Terms</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight">
            Terms of Service
          </h1>
          <p className="text-sm text-slate-muted">
            Last updated: December 2026 · Plain terms for using Wishlink.
          </p>
        </div>

        <div className="paper-tag rounded-3xl p-6 sm:p-10 space-y-8 text-sm leading-relaxed text-ink/90 border border-parchment md-elevation-1">
          <section className="space-y-3">
            <h2 className="text-xl font-serif font-bold text-ink flex items-center gap-2">
              <FileText className="w-5 h-5 text-ribbon" aria-hidden="true" />
              1. Acceptance &amp; Eligibility
            </h2>
            <p>
              By accessing or using Wishlink (&quot;the Service&quot;), you agree to these Terms of
              Service and confirm you are at least 18 years old (or the age of majority in your
              jurisdiction). If you do not agree, please do not use the Service.
            </p>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-spruce" aria-hidden="true" />
              2. Service Description &amp; Boundaries
            </h2>
            <p>
              Wishlink organizes wishlist items and coordinates per-request shipping address
              disclosure between registry owners and guests.
            </p>
            <p>
              Wishlink is <strong>not a merchant, retailer, courier, or payment processor</strong>.
              Purchases take place directly on third-party merchant websites, and a reservation
              represents intent to gift rather than proof of purchase or delivery.
            </p>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink">
              3. Acceptable Use
            </h2>
            <p>When using Wishlink, you agree not to:</p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-muted">
              <li>List prohibited, illegal, dangerous, or restricted goods or services.</li>
              <li>Attempt to scrape, brute-force, or enumerate private access tokens or addresses.</li>
              <li>Maliciously lock registries through automated or spam reservations.</li>
              <li>Impersonate individuals or organizations without authorization.</li>
            </ul>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-caramel" aria-hidden="true" />
              4. Third-Party Products &amp; Disclaimers
            </h2>
            <p>
              Product titles, images, and prices extracted from external retailer links are
              point-in-time previews. Merchants frequently change pricing and stock availability.
              Wishlink provides the Service &quot;as is&quot; without warranty of merchant
              availability, pricing accuracy, or delivery fulfillment.
            </p>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink">
              5. Account Termination &amp; Deletion
            </h2>
            <p>
              You may delete your account at any time in Profile &amp; Privacy Settings. We may
              suspend or terminate accounts that violate these terms or abuse platform rate limits.
            </p>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink">6. Contact</h2>
            <p className="text-xs sm:text-sm text-slate-muted">
              Questions regarding these Terms of Service may be sent to{' '}
              <a
                href="mailto:support@wishlink.me"
                className="text-ribbon font-semibold hover:underline"
              >
                support@wishlink.me
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
