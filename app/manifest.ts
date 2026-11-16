import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Wishlink — Universal Privacy-First Registry',
    short_name: 'Wishlink',
    description: 'One link for everything you want. Your home address stays 100% private.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F4F0E5',
    theme_color: '#1D3B2F',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}
