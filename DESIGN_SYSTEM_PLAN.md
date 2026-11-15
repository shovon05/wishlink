# Professional Design System & Theming Architecture Plan

## 1. Project Overview & Audit

An inspection of the current **Wishlink** codebase reveals:
* **Tech Stack:** Next.js 16 (App Router with Turbopack), React 19, Tailwind CSS v4 (`@tailwindcss/postcss`), Supabase SSR, Lucide icons.
* **Current Styling State:** Static light luxury palette (`--color-cotton: #FAF2E9`, `--color-ink: #2C1B10`, parchment borders, caramel/mocha/blush accents). No dark mode support currently exists.
* **Category System:** Categories exist as basic strings (`All Gifts`, `Kitchenware`, `Home & Bedding`, `Audio & Tech`, `Style`, etc.) but share identical styling without category color differentiation.
* **Authentication State:** Zero hardcoded demo credentials in production auth. Authentication supports Passkey (WebAuthn) and Google OAuth. The `/demo` page serves as an interactive simulation of the gifting and reservation flow.
* **Build State:** Prerendering requires fallback handling for client Supabase instantiation when environment variables are not loaded during build time.

---

## 2. Category-Based Token Architecture

We define semantic category tokens mapped to the 4 reference palettes with automatic contrast adjustment for both Light and Dark modes:

### Palette Mapping
| Palette ID | Palette Name | Colors (Light Mode) | Suggested Categories | Dark Mode Adaptation |
| :--- | :--- | :--- | :--- | :--- |
| **01** | **Coral / Sunset** | Primary `#FF9A86`, Secondary `#FFB399`, Supporting `#FFD7A6`, Surface `#FFF8F3` | Food, Gifts, Lifestyle, Creative Products, Seasonal | Deep ember surface `#241512`, vibrant coral `#FF9A86`, warm border `#3D241E` |
| **02** | **Blush / Rose** | Primary `#E2B4BE`, Secondary `#F7D6CF`, Surface `#FFF5F4`, Neutral `#4A4A4A` | Beauty, Skincare, Fashion, Personal Care, Wellness, Style | Rich plum/rose surface `#22161A`, rose accent `#E2B4BE`, border `#3B232C` |
| **03** | **Forest / Earth** | Primary `#1D3B2F`, Secondary `#7E8C69`, Supporting `#C7B48A`, Surface `#F4F0E5` | Organic, Home & Living, Garden, Nature, Outdoor, Bedding, Kitchen | Deep woodland surface `#111C17`, sage accent `#8EA078`, border `#1F352B` |
| **04** | **Deep Teal / Emerald**| Primary `#0A2328`, Secondary `#125450`, Accent `#29835F`, Supporting `#8BBB93` | Electronics, Technology, Sports, Accessories, Audio & Tech | Deep abyss surface `#0A1618`, emerald accent `#3DBB88`, border `#153036` |
| **00** | **Classic Neutral (Fallback)**| Primary `#8A5E3B`, Secondary `#C48B54`, Surface `#FAF2E9`, Border `#EAD9C4` | All Gifts, Uncategorized, Other | Obsidian surface `#181614`, caramel accent `#D9A26A`, border `#2F2A26` |

---

## 3. Light Mode & Dark Mode System

### CSS Variable Centralization (`app/globals.css`)
Semantic root variables for day & night:
* `--surface-canvas`: `#FAF2E9` (Light) vs `#121110` (Dark)
* `--surface-card`: `#FFFFFF` (Light) vs `#1A1816` (Dark)
* `--surface-subtle`: `#F4E8D8` (Light) vs `#24211E` (Dark)
* `--text-primary`: `#2C1B10` (Light) vs `#F5EDE4` (Dark)
* `--text-muted`: `#7A5F4B` (Light) vs `#A89587` (Dark)
* `--border-subtle`: `#EAD9C4` (Light) vs `#2D2824` (Dark)
* `--border-hover`: `#C48B54` (Light) vs `#5C4E43` (Dark)

### Theme Provider & Zero-Flash Loading
* **`components/ThemeProvider.tsx`**: Client component managing `'light' | 'dark' | 'system'`.
* **Zero-Flash Script**: Embedded inline `<script>` in `<head>` that immediately inspects `localStorage` and `prefers-color-scheme`, adding the `.dark` class to `<html>` prior to first DOM paint.
* **`components/ThemeToggle.tsx`**: Accessible 3-way toggle (Light, Dark, System) with keyboard navigation, visible focus indicators, and accessible ARIA attributes. Integrated into both Desktop and Mobile headers.

---

## 4. Account & Sandbox Experience

1. **Production Authentication (`app/(auth)/login/page.tsx`):**
   * Keep zero hardcoded demo credentials.
   * Offer authentic Passkey (WebAuthn/Biometrics) and Google OAuth.
   * Add Email Magic Link / OTP authentication with strict format validation and password recovery support.
2. **Clearly Labeled Sandbox (`app/demo/page.tsx`):**
   * Explicitly brand `/demo` as **"Interactive Registry Sandbox"**.
   * Display a prominent disclaimer banner: *"Sandbox Environment — Uses sample mock data for demonstration purposes. No real transactions or addresses are stored."*
   * Cleanly distinguish marketing preview from real user accounts.

---

## 5. Implementation Roadmap

1. **Step 1: Design Tokens & CSS Variables**
   * Update `app/globals.css` with semantic color tokens, day/night mode rules, and category palettes.
   * Add category CSS classes (`category-theme-coral`, `category-theme-blush`, `category-theme-earth`, `category-theme-teal`, `category-theme-neutral`).
2. **Step 2: Theme Infrastructure**
   * Implement `lib/category-theme.ts` (helper mapping category strings to tokens & palettes).
   * Implement `components/ThemeProvider.tsx` and `components/ThemeToggle.tsx`.
   * Add flash-prevention script to `app/layout.tsx`.
3. **Step 3: Component Adaptation**
   * Update headers (`app/dashboard/layout.tsx`, `app/page.tsx`, `app/[username]/page.tsx`) with the theme toggle.
   * Update product cards, badges, and filters in `components/SortableWishlist.tsx`, `app/[username]/page.tsx`, and `app/demo/page.tsx` to display category-specific theming in both day and night modes.
4. **Step 4: Auth & Sandbox Polish**
   * Enhance `app/(auth)/login/page.tsx` with email authentication option and clear validation.
   * Add prominent Sandbox/Preview banners to `/demo`.
5. **Step 5: Testing & Verification**
   * Verify with `npm test`, `npm run build`, and visual checks across all categories in Light and Dark modes.
