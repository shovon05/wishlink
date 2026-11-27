/**
 * Shared validation helpers for public Wishlink handles and UUID parameters.
 * Kept aligned with database constraint `profiles_username_not_reserved` in migration 007.
 */

export const RESERVED_HANDLES: readonly string[] = [
  'admin',
  'administrator',
  'support',
  'demo',
  'api',
  'system',
  'auth',
  'login',
  'logout',
  'signup',
  'register',
  'settings',
  'dashboard',
  'onboarding',
  'wishlist',
  'help',
  'about',
  'privacy',
  'terms',
  'contact',
  'notifications',
  'reservations',
  'mfa-challenge',
  'root',
  'security',
  'public',
]

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUuid(value: string | null | undefined): boolean {
  if (!value || typeof value !== 'string') return false
  return UUID_REGEX.test(value.trim())
}

export function isValidHandleFormat(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,30}$/.test(username)
}

export function isReservedHandle(username: string): boolean {
  const lower = username.trim().toLowerCase()
  return lower.startsWith('user_') || RESERVED_HANDLES.includes(lower)
}

export function validateHandleCandidate(rawUsername: string): {
  valid: boolean
  normalized: string
  error?: string
} {
  const normalized = rawUsername.trim().toLowerCase()
  if (!normalized) {
    return { valid: false, normalized, error: 'Handle is required.' }
  }
  if (!isValidHandleFormat(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Username must be 3-30 characters (letters, numbers, underscores only).',
    }
  }
  if (normalized.startsWith('user_')) {
    return {
      valid: false,
      normalized,
      error: 'Usernames cannot begin with "user_" as that prefix is reserved.',
    }
  }
  if (RESERVED_HANDLES.includes(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'This handle is a reserved system word. Please choose another.',
    }
  }
  return { valid: true, normalized }
}

export function escapeSqlLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}
