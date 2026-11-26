import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Wishlink — Universal Privacy-First Registry',
    short_name: 'Wishlink',
    description: 'One link for everything you want. Your home address stays private.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F6F8F7',
    theme_color: '#233C4B',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}
