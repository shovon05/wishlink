import type { Metadata } from 'next'
import { Fraunces, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/ThemeProvider'

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
})

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://wishlink.me'),
  title: {
    default: 'Wishlink | Universal Wishlists Without Public Addresses',
    template: '%s | Wishlink',
  },
  description:
    'Collect wishes from any online store in one shareable link. Friends reserve gifts without accounts, and you approve delivery addresses per request.',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: 'Wishlink',
    title: 'Wishlink | Universal Wishlists Without Public Addresses',
    description:
      'Collect wishes from any online store in one shareable link. Friends reserve gifts without accounts, and you approve delivery addresses per request.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Wishlink | Universal Wishlists Without Public Addresses',
    description:
      'Collect wishes from any online store in one shareable link. Friends reserve gifts without accounts, and you approve delivery addresses per request.',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fraunces.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}
    >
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
      <body className="font-sans bg-cotton text-ink antialiased selection:bg-[#FAC846]/45 selection:text-[#233C4B] min-h-screen">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  )
}
