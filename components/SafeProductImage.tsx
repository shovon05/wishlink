'use client'

import { useState } from 'react'
import Image from 'next/image'
import { PackageOpen, User } from 'lucide-react'
import { getSafeHttpUrl } from '@/lib/url-utils'

interface SafeProductImageProps {
  src?: string | null
  alt: string
  sizes?: string
  className?: string
  fallbackType?: 'product' | 'avatar'
  fallbackLabel?: string
  unoptimized?: boolean
  referrerPolicy?: React.HTMLAttributeReferrerPolicy
}

const OPTIMIZED_HOSTS = new Set(['images.unsplash.com', 'lh3.googleusercontent.com'])

function isOptimizedHost(url: string): boolean {
  try {
    const parsed = new URL(url)
    return (
      OPTIMIZED_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith('.supabase.co')
    )
  } catch {
    return false
  }
}

export default function SafeProductImage({
  src,
  alt,
  sizes = '128px',
  className = 'object-cover',
  fallbackType = 'product',
  fallbackLabel,
  unoptimized = false,
  referrerPolicy = 'no-referrer',
}: SafeProductImageProps) {
  const safeSrc = getSafeHttpUrl(src)
  const [hasError, setHasError] = useState(false)
  const [prevSrc, setPrevSrc] = useState(safeSrc)

  if (prevSrc !== safeSrc) {
    setPrevSrc(safeSrc)
    setHasError(false)
  }

  if (!safeSrc || hasError) {
    if (fallbackType === 'avatar') {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-parchment-light to-parchment text-slate-muted">
          <User className="w-10 h-10 stroke-[1.8]" aria-hidden="true" />
        </div>
      )
    }

    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-slate-muted gap-1.5 text-xs px-2 text-center">
        <PackageOpen className="w-8 h-8 text-caramel/45 stroke-[1.3]" aria-hidden="true" />
        {fallbackLabel && <span>{fallbackLabel}</span>}
      </div>
    )
  }

  // Only route allowlisted hosts through Next.js image optimizer; render other HTTPS product URLs directly
  if (!unoptimized && isOptimizedHost(safeSrc)) {
    return (
      <Image
        src={safeSrc}
        alt={alt}
        fill
        sizes={sizes}
        referrerPolicy={referrerPolicy}
        onError={() => setHasError(true)}
        className={className}
      />
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={safeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy={referrerPolicy}
      onError={() => setHasError(true)}
      className={`w-full h-full ${className}`}
    />
  )
}
