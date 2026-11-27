'use client'

import { useState } from 'react'
import Image from 'next/image'
import { PackageOpen, User } from 'lucide-react'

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

export default function SafeProductImage({
  src,
  alt,
  sizes = '128px',
  className = 'object-cover',
  fallbackType = 'product',
  fallbackLabel,
  unoptimized = false,
  referrerPolicy,
}: SafeProductImageProps) {
  const [hasError, setHasError] = useState(false)
  const [prevSrc, setPrevSrc] = useState(src)

  if (prevSrc !== src) {
    setPrevSrc(src)
    setHasError(false)
  }

  if (!src || hasError) {
    if (fallbackType === 'avatar') {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-parchment-light to-parchment text-slate-muted">
          <User className="w-10 h-10 stroke-[1.8]" />
        </div>
      )
    }

    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-slate-muted gap-1.5 text-xs px-2 text-center">
        <PackageOpen className="w-8 h-8 text-caramel/45 stroke-[1.3]" />
        {fallbackLabel && <span>{fallbackLabel}</span>}
      </div>
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={unoptimized}
      referrerPolicy={referrerPolicy}
      onError={() => setHasError(true)}
      className={className}
    />
  )
}
