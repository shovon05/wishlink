import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://wishlink.me'

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/about', '/demo', '/privacy', '/terms', '/login'],
        disallow: [
          '/dashboard',
          '/dashboard/*',
          '/api/*',
          '/auth/*',
          '/reservations/*',
          '/mfa-challenge',
          '/onboarding',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
