import type { Metadata } from 'next'
import './globals.css'
import { ThemeProvider } from '@/components/ThemeProvider'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://wishlink.me'),
  title: {
    default: 'Wishlink — Curate Everything. Keep Your Privacy.',
    template: '%s | Wishlink',
  },
  description:
    'Curate gifts from any boutique or store worldwide. Share your bespoke private link. Friends reserve gifts seamlessly with zero exposed personal addresses.',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: 'Wishlink',
    title: 'Wishlink — Curate Everything. Keep Your Privacy.',
    description:
      'Curate gifts from any boutique or store worldwide. Share your bespoke private link. Friends reserve gifts seamlessly with zero exposed personal addresses.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Wishlink — Curate Everything. Keep Your Privacy.',
    description:
      'Curate gifts from any boutique or store worldwide. Share your bespoke private link. Friends reserve gifts seamlessly with zero exposed personal addresses.',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var key = 'wishlink-theme-pref';
                  var pref = localStorage.getItem(key);
                  var isDark = pref === 'dark' || (pref !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
                  var root = document.documentElement;
                  if (isDark) {
                    root.classList.add('dark');
                    root.setAttribute('data-theme', 'dark');
                    root.style.colorScheme = 'dark';
                  } else {
                    root.classList.remove('dark');
                    root.setAttribute('data-theme', 'light');
                    root.style.colorScheme = 'light';
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="font-sans bg-cotton text-ink antialiased selection:bg-blush/50 selection:text-ink min-h-screen">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
