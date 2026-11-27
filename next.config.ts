import type { NextConfig } from "next";

const commonSecurityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
];

const noStorePrivateHeaders = [
  { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, private' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
];

const nextConfig: NextConfig = {
  images: {
    contentDispositionType: 'inline',
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: commonSecurityHeaders,
      },
      {
        source: '/reservations/:path*',
        headers: [
          ...noStorePrivateHeaders,
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
      {
        source: '/dashboard/:path*',
        headers: noStorePrivateHeaders,
      },
      {
        source: '/onboarding/:path*',
        headers: noStorePrivateHeaders,
      },
      {
        source: '/mfa-challenge',
        headers: noStorePrivateHeaders,
      },
      {
        source: '/auth/:path*',
        headers: noStorePrivateHeaders,
      },
      {
        source: '/api/:path*',
        headers: noStorePrivateHeaders,
      },
    ];
  },
};

export default nextConfig;
