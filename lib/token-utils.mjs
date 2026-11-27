/**
 * Safely extracts a gift reservation bearer token from the client URL.
 * Prioritizes URL fragment hash (#token=...) to prevent token leakage in HTTP access logs,
 * reverse proxy logs, and Referer headers (DEC-003).
 *
 * Uses boundary-aware matching so parameters like "my_token=" do not match "token=",
 * and handles malformed percent-encoding without throwing.
 *
 * @param {string} [hash] - The window.location.hash value
 * @param {string} [search] - The window.location.search value (fallback)
 * @returns {string | null}
 */
function extractBoundaryToken(segment) {
  if (!segment || typeof segment !== 'string') return null
  const match = segment.match(/(?:^|[#?&])token=([^&#]+)/)
  if (!match || !match[1]) return null

  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

export function resolveTokenFromUrl(hash = '', search = '') {
  // 1. High-priority fragment extraction (Zero HTTP wire transmission)
  const fragmentToken = extractBoundaryToken(hash)
  if (fragmentToken) return fragmentToken

  // 2. Backward compatibility fallback for legacy query params
  const queryToken = extractBoundaryToken(search)
  if (queryToken) return queryToken

  return null
}
