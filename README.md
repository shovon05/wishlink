# Wishlink

> **Everything you wish for. One private link.**

Wishlink is a privacy-first universal wishlist and gift registry platform. It allows users to curate items from any online store (Amazon, Etsy, Target, Apple, Shopify, or local boutiques), share a single public link, prevent awkward duplicate purchases with real-time atomic locking, and safely coordinate gift deliveries without ever publicly exposing residential addresses.

---

## Key Features

- **Universal Product Scraper:** Paste any store link. Wishlink extracts high-resolution imagery, titles, structured prices, and currencies using Schema.org JSON-LD and OpenGraph metadata, with graceful manual entry fallback.
- **IP-Pinned SSRF-Hardened Crawler:** Server-side fetches pin DNS-resolved public IPs at the socket layer, block IPv4/IPv6 loopback, RFC 1918 private subnets, and cloud instance metadata endpoints (`169.254.169.254`), validate `Content-Type` (`text/html`/`application/xhtml+xml`), follow manual redirects, and enforce an 8s total deadline + 4 MB response limit.
- **Per-Request Delivery Privacy:** Residential addresses are isolated in private tables protected by PostgreSQL Row Level Security (RLS), never published on public profiles, and disclosed per gift via immutable owner-selected field snapshots.
- **Hashed Token Access & Fragment URLs:** Secret gift reservation access tokens are hashed via SHA-256 (`token_hash`) before storage in an isolated `private` schema. Links pass the bearer token via URL fragments (`#token=...`) so tokens are never transmitted in HTTP headers, logged in proxies, or leaked in `Referer` headers.
- **Atomic Duplicate Prevention:** Gifts are reserved using PostgreSQL row-level locks (`SELECT ... FOR UPDATE`), eliminating race conditions and duplicate gifts.
- **Strict Per-Request Approval & Auto-Expiry:** Reservation holds expire automatically after 7 days without approval (or 14 days after approval), releasing held items back to available status and revoking address permissions.
- **Spoiler-Free / Surprise Mode:** Registry owners can enable Surprise Mode to keep gift titles and photos hidden on their dashboard and in notifications, preserving the magic of the surprise while still approving delivery handoffs.
- **Batch Reordering:** Drag-and-drop wishlist sorting updates all positions in a single atomic database RPC roundtrip.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **UI & Styling:** React 19, Tailwind CSS v4, Lucide Icons, `@dnd-kit`
- **Database & Auth:** Supabase (PostgreSQL, Row Level Security, SECURITY DEFINER RPCs, Passkeys & TOTP AAL2 MFA)
- **Email:** Resend
- **Testing:** Node.js native test runner (`node --test`)
- **CI/CD:** GitHub Actions (TypeScript typecheck, ESLint, unit tests, Next.js build)

---

## Getting Started

### 1. Prerequisites

- **Node.js:** v20.x or higher
- **npm:** v10.x or higher
- **Supabase Project:** A Supabase project with PostgreSQL 15+

### 2. Environment Variables

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
RESEND_API_KEY=your-resend-api-key
RESEND_FROM_EMAIL=Wishlink <notifications@yourdomain.com>
WEBHOOK_SECRET=your-webhook-hmac-or-bearer-secret
CRON_SECRET=your-cron-bearer-secret
```

### 3. Database Migrations

Apply the versioned SQL migrations in order located in `supabase/migrations/`:

```
supabase/
  ├── config.toml                                 # Canonical Supabase CLI local/project configuration
  └── migrations/
      ├── 001_initial_schema.sql                  # Profiles, addresses, wishlist_items, RLS
      ├── 002_reservation_system.sql              # Reservations, private secrets schema, atomic locks & RPCs
      ├── 003_notifications.sql                   # Notifications table and triggers
      ├── 004_security_hardening.sql              # Batch reorder RPC, auto-expiry sweeper, search_path security
      ├── 005_fix_reservation_lifecycle.sql       # Per-request approval enforcement & 7-day/14-day expiry cleanup
      ├── 006_grant_table_permissions.sql         # Table & function grants for authenticated/anon roles
      ├── 007_security_and_lifecycle_hardening.sql# Reserved handles, AAL2 triggers, welcome email log
      ├── 008_fix_privileges_and_ticket_status.sql# Least-privilege table/column grants & ticket status RPC
      └── 009_comprehensive_security_and_lifecycle.sql # Server redaction RPCs, IP rate limits, snapshots & sent_by_gifter
```

You can apply them using the Supabase CLI:

```bash
supabase db push
```

Or execute them in sequence using the Supabase SQL Editor.

### 4. Install Dependencies & Run

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to view the application.

---

## Testing & Quality Assurance

```bash
# Run unit test suite (SSRF validation, token resolution, reserved handles, email XSS)
npm test

# Typecheck TypeScript without emitting JS
npx tsc --noEmit

# Run ESLint
npm run lint

# Run full verification suite
npm run verify

# Production build
npm run build
```

---

## License

This project is licensed under the MIT License.
