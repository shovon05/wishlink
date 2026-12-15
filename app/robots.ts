import { MetadataRoute } from 'next'
import { getSafeSiteUrl } from '@/lib/url-utils'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSafeSiteUrl().origin

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/about', '/demo', '/privacy', '/terms'],
        disallow: [
          '/dashboard',
          '/dashboard/*',
          '/api/*',
          '/auth/*',
          '/reservations/*',
          '/mfa-challenge',
          '/onboarding',
          '/login',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
