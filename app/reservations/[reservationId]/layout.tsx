import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Private Gift Ticket — Wishlink',
  description: 'Private reservation status and delivery instructions.',
  robots: {
    index: false,
    follow: false,
  },
}

export default function ReservationsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
