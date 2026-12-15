/**
 * Shared URL, redirect, and site-origin validation helpers.
 */

export function normalizeHttpUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.includes('.') && !trimmed.includes(' ') && !trimmed.includes(':')) {
    return `https://${trimmed}`
  }
  return trimmed
}

export function validateHttpUrl(raw: string): string | null {
  const normalized = normalizeHttpUrl(raw)
  if (!normalized) return ''
  try {
    const parsed = new URL(normalized)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    if (parsed.username || parsed.password) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function getSafeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    if (parsed.username || parsed.password) return null
    return parsed.toString()
  } catch {
    return null
  }
}

export function getSafeSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (raw) {
    try {
      const parsed = new URL(raw)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed
      }
    } catch {
      // Fall through to safe canonical default
    }
  }
  return new URL('https://wishlink.me')
}

export function getSafeNextPath(rawNext: string | null | undefined): string {
  if (!rawNext || typeof rawNext !== 'string') return '/dashboard'
  const trimmed = rawNext.trim()
  if (
    trimmed.startsWith('/') &&
    !trimmed.startsWith('//') &&
    !trimmed.startsWith('/\\') &&
    !/[\r\n\0]/.test(trimmed)
  ) {
    try {
      const resolved = new URL(trimmed, 'https://wishlink.me')
      if (resolved.origin === 'https://wishlink.me') {
        return `${resolved.pathname}${resolved.search}${resolved.hash}`
      }
    } catch {
      return '/dashboard'
    }
  }
  return '/dashboard'
}
