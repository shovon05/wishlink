/**
 * Safely extracts a gift reservation bearer token from the client URL fragment.
 * Only accepts URL fragment hashes (#token=...) to prevent token leakage in HTTP access logs,
 * reverse proxy logs, browser server history, and Referer headers (DEC-003).
 *
 * Legacy query string (?token=...) parameters are intentionally ignored and rejected.
 * Uses boundary-aware matching so parameters like "my_token=" do not match "token=",
 * and handles malformed percent-encoding without throwing.
 *
 * @param {string} [hash] - The window.location.hash value
 * @returns {string | null}
 */
function extractBoundaryToken(segment) {
  if (!segment || typeof segment !== 'string') return null
  const match = segment.match(/(?:^|[#&])token=([^&#]+)/)
  if (!match || !match[1]) return null

  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

export function resolveTokenFromUrl(hash = '') {
  return extractBoundaryToken(hash)
}
