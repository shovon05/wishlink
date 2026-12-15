import { ImageResponse } from 'next/og'

export const alt = 'Wishlink — Universal Wishlists Without Public Addresses'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background: '#F6F8F7',
          color: '#233C4B',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            fontSize: 32,
            fontWeight: 700,
          }}
        >
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: '#233C4B',
              color: '#FAC846',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 28,
            }}
          >
            W
          </div>
          <span>Wishlink</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '920px' }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>
            One wishlist link from any store, without posting your address.
          </div>
          <div style={{ fontSize: 28, color: '#4D6978', fontFamily: 'sans-serif' }}>
            Per-request address approval · Duplicate prevention · No account needed for friends
          </div>
        </div>

        <div
          style={{
            height: 8,
            width: '100%',
            borderRadius: 8,
            background: 'linear-gradient(90deg, #233C4B, #5F9B8C, #A0C382, #FAC846, #FF7D2D)',
          }}
        />
      </div>
    ),
    { ...size }
  )
}
