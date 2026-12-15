import Link from 'next/link'
import ThemeToggle from '@/components/ThemeToggle'
import { ArrowLeft, ShieldCheck, Lock, EyeOff, Server, Key } from 'lucide-react'

export const metadata = {
  title: 'Privacy Policy',
  description: 'How Wishlink handles your shipping address, account data, retention, and privacy.',
}

export default function PrivacyPolicyPage() {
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
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-spruce-light text-spruce text-xs font-semibold border border-spruce/30">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Per-Request Address Privacy</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-ink tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-muted">
            Last updated: December 2026 · Plain-English summary of how data is stored, shared, and
            deleted.
          </p>
        </div>

        <div className="paper-tag rounded-3xl p-6 sm:p-10 space-y-8 text-sm leading-relaxed text-ink/90 border border-parchment md-elevation-1">
          <section className="space-y-3">
            <h2 className="text-xl font-serif font-bold text-ink flex items-center gap-2">
              <EyeOff className="w-5 h-5 text-spruce" aria-hidden="true" />
              1. Core Principle: No Public Addresses
            </h2>
            <p>
              Traditional registries often publish your home address or share it automatically with
              anyone who clicks a link. Wishlink separates your public wishlist from your private
              delivery destinations.
            </p>
            <p>
              Your physical shipping address is never displayed on your public profile, never
              embedded in HTML metadata, and never included in notification emails.
            </p>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink flex items-center gap-2">
              <Key className="w-5 h-5 text-ribbon" aria-hidden="true" />
              2. Token Hashing &amp; Per-Request Approval
            </h2>
            <p>
              When a guest reserves a gift, the server generates a 256-bit random bearer token and
              stores only its one-way SHA-256 hash:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-muted">
              <li>
                <strong className="text-ink">Fragment-Only Tickets:</strong> Ticket secrets are
                carried in the URL fragment (<code>#token=…</code>) rather than query parameters so
                they are not transmitted in HTTP GET requests.
              </li>
              <li>
                <strong className="text-ink">Explicit Selection &amp; Snapshot:</strong> You select
                which destination and which fields (recipient name, street address, phone, delivery
                notes) to disclose per gift. Approval creates an immutable snapshot for that single
                request.
              </li>
              <li>
                <strong className="text-ink">Expiry &amp; Revocation:</strong> Unreviewed requests
                expire after 7 days. Approved snapshots expire after your chosen window (3–30 days,
                default 14 days) or immediately when you revoke access, mark received, or when a
                gifter marks the gift sent. Revoking prevents further retrieval from Wishlink, though
                it cannot erase details a gifter already copied or saved.
              </li>
            </ul>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink flex items-center gap-2">
              <Server className="w-5 h-5 text-caramel" aria-hidden="true" />
              3. Information We Collect &amp; Sub-Processors
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-slate-muted">
              <li>
                <strong className="text-ink">Account Data:</strong> Email address and authentication
                identifiers (Google OAuth, email link, passkeys, TOTP).
              </li>
              <li>
                <strong className="text-ink">Profile &amp; Wishlist Items:</strong> Handle, display
                name, optional bio, visibility settings, product links, titles, images, and prices.
              </li>
              <li>
                <strong className="text-ink">Delivery Addresses:</strong> Saved shipping details
                protected by TLS in transit, cloud provider encryption at rest, and PostgreSQL
                Row-Level Security (RLS) isolating rows to the owning account.
              </li>
              <li>
                <strong className="text-ink">Optional Gifter Email:</strong> If a guest supplies an
                email for status updates, it is stored in the private secrets schema solely to
                deliver approval/decline emails and is purged on completion, cancellation, or expiry.
              </li>
              <li>
                <strong className="text-ink">Infrastructure Sub-Processors:</strong> Wishlink uses
                Supabase (authentication and PostgreSQL hosting), Resend (transactional email), and
                our application hosting provider. We do not run advertising trackers or sell data.
              </li>
            </ul>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink flex items-center gap-2">
              <Lock className="w-5 h-5 text-spruce" aria-hidden="true" />
              4. Age Requirement, Export &amp; Account Deletion
            </h2>
            <p className="text-xs sm:text-sm text-slate-muted">
              Wishlink is intended for users aged 18 and older (or the age of digital consent in your
              jurisdiction). You can export your data as JSON or permanently delete your account and
              all associated records anytime from{' '}
              <Link href="/dashboard/settings" className="text-caramel font-semibold underline">
                Profile &amp; Privacy Settings
              </Link>
              .
            </p>
          </section>

          <section className="space-y-3 border-t border-parchment pt-6">
            <h2 className="text-xl font-serif font-bold text-ink">5. Contact</h2>
            <p className="text-xs sm:text-sm text-slate-muted">
              For privacy questions, data requests, or security disclosures, contact{' '}
              <a
                href="mailto:privacy@wishlink.me"
                className="text-ribbon font-semibold hover:underline"
              >
                privacy@wishlink.me
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
