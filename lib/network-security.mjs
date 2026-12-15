/**
 * Parses an IPv4 dotted-quad into 4 octets, or returns null if invalid.
 *
 * @param {string} ip
 * @returns {number[] | null}
 */
function parseIPv4(ip) {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  const octets = []
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const num = Number(part)
    if (num < 0 || num > 255) return null
    octets.push(num)
  }
  return octets
}

/**
 * Checks whether 4 IPv4 octets fall in private, loopback, link-local, CGNAT, or reserved ranges.
 *
 * @param {number[]} octets
 * @returns {boolean}
 */
function isPrivateIPv4Octets([a, b, c]) {
  if (a === 127) return true // Loopback 127.0.0.0/8
  if (a === 10) return true // RFC 1918 10.0.0.0/8
  if (a === 192 && b === 168) return true // RFC 1918 192.168.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true // RFC 1918 172.16.0.0/12
  if (a === 169 && b === 254) return true // Link-local & Cloud Metadata 169.254.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true // CGNAT 100.64.0.0/10
  if (a === 0) return true // Current network 0.0.0.0/8
  if (a === 192 && b === 0 && c === 0) return true // IETF Protocol Assignments 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true // TEST-NET-1 192.0.2.0/24
  if (a === 198 && b === 51 && c === 100) return true // TEST-NET-2 198.51.100.0/24
  if (a === 203 && b === 0 && c === 113) return true // TEST-NET-3 203.0.113.0/24
  if (a === 198 && (b === 18 || b === 19)) return true // Benchmarking 198.18.0.0/15
  if (a >= 224) return true // Multicast (224.0.0.0/4) & Reserved/Broadcast (240.0.0.0/4)
  return false
}

/**
 * Expands an IPv6 address (with optional embedded IPv4 tail) into 8 16-bit integers,
 * or returns null if the string is not a valid IPv6 literal.
 *
 * @param {string} rawIp
 * @returns {number[] | null}
 */
function parseIPv6(rawIp) {
  let ip = rawIp
  const zoneIdx = ip.indexOf('%')
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx)
  }

  // Handle embedded IPv4 suffix (e.g., ::ffff:127.0.0.1)
  if (ip.includes('.')) {
    const lastColon = ip.lastIndexOf(':')
    if (lastColon === -1) return null
    const ipv4Octets = parseIPv4(ip.slice(lastColon + 1))
    if (!ipv4Octets) return null
    const hi = ((ipv4Octets[0] << 8) | ipv4Octets[1]).toString(16)
    const lo = ((ipv4Octets[2] << 8) | ipv4Octets[3]).toString(16)
    ip = `${ip.slice(0, lastColon + 1)}${hi}:${lo}`
  }

  const doubleColonParts = ip.split('::')
  if (doubleColonParts.length > 2) return null

  const left = doubleColonParts[0] ? doubleColonParts[0].split(':').filter(Boolean) : []
  const right = doubleColonParts.length === 2 && doubleColonParts[1]
    ? doubleColonParts[1].split(':').filter(Boolean)
    : []

  const totalExplicit = left.length + right.length
  if (doubleColonParts.length === 1 && totalExplicit !== 8) return null
  if (doubleColonParts.length === 2 && totalExplicit > 7) return null

  const zeroCount = doubleColonParts.length === 2 ? 8 - totalExplicit : 0
  const groups = [...left, ...Array(zeroCount).fill('0'), ...right]
  if (groups.length !== 8) return null

  const values = []
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/i.test(g)) return null
    values.push(parseInt(g, 16))
  }
  return values
}

/**
 * Validates whether an IP address or hostname literal belongs to private, loopback,
 * link-local, cloud metadata, or reserved ranges (both IPv4 and IPv6).
 *
 * @param {string} ip
 * @returns {boolean}
 */
export function isPrivateOrReservedIP(ip) {
  if (!ip || typeof ip !== 'string') return true

  let normalized = ip.trim().toLowerCase()
  if (normalized.startsWith('[') && normalized.endsWith(']')) {
    normalized = normalized.slice(1, -1)
  }
  if (!normalized) return true

  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal')
  ) {
    return true
  }

  const ipv4Octets = parseIPv4(normalized)
  if (ipv4Octets) {
    return isPrivateIPv4Octets(ipv4Octets)
  }

  const groups = parseIPv6(normalized)
  if (groups) {
    const [g0, g1, g2, g3, g4, g5, g6, g7] = groups

    const isAllZeroPrefix = g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0
    if (isAllZeroPrefix && g6 === 0 && (g7 === 0 || g7 === 1)) return true

    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && (g5 === 0xffff || g5 === 0)) {
      const mappedOctets = [(g6 >> 8) & 0xff, g6 & 0xff, (g7 >> 8) & 0xff, g7 & 0xff]
      return isPrivateIPv4Octets(mappedOctets)
    }

    if ((g0 & 0xffc0) === 0xfe80) return true
    if ((g0 & 0xfe00) === 0xfc00) return true
    if ((g0 & 0xff00) === 0xff00) return true
    if (g0 === 0x2001 && g1 === 0x0db8) return true

    return false
  }

  return false
}

export const isRestrictedIP = isPrivateOrReservedIP

/**
 * Validates external URL syntax, scheme, userinfo, and port before DNS resolution.
 *
 * @param {string} rawUrl
 * @returns {{ valid: boolean; error?: string; parsedUrl?: URL; hostname?: string }}
 */
export function validateExternalFetchUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, error: 'Malformed URL provided.' }
  }

  try {
    const parsed = new URL(rawUrl.trim())
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Only HTTP and HTTPS URLs are supported.' }
    }
    if (parsed.username || parsed.password) {
      return { valid: false, error: 'Embedded credentials in URLs are not permitted.' }
    }
    if (parsed.port) {
      const allowedPort = parsed.protocol === 'https:' ? '443' : '80'
      if (parsed.port !== allowedPort) {
        return { valid: false, error: 'Unsupported network port.' }
      }
    }

    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    if (!hostname || isPrivateOrReservedIP(hostname)) {
      return { valid: false, error: 'Target host is restricted or invalid.' }
    }

    return { valid: true, parsedUrl: parsed, hostname }
  } catch {
    return { valid: false, error: 'Malformed URL provided.' }
  }
}

/**
 * Validates that every DNS-resolved address is public and selects a single pinned IP
 * for direct socket connection, preventing DNS rebinding / TOCTOU bypasses.
 *
 * @param {Array<{ address: string; family: number }>} addresses
 * @returns {{ address: string; family: number } | null}
 */
export function selectPinnedPublicAddress(addresses) {
  if (!Array.isArray(addresses) || addresses.length === 0) {
    return null
  }

  for (const entry of addresses) {
    if (!entry || typeof entry.address !== 'string' || isPrivateOrReservedIP(entry.address)) {
      return null
    }
  }

  const first = addresses[0]
  return {
    address: first.address,
    family: first.family === 6 ? 6 : 4,
  }
}

/**
 * Checks whether a Content-Type header represents HTML/XHTML suitable for metadata extraction.
 *
 * @param {string | null | undefined} contentType
 * @returns {boolean}
 */
export function isAllowedHtmlContentType(contentType) {
  if (!contentType || typeof contentType !== 'string') return false
  const mime = contentType.split(';')[0].trim().toLowerCase()
  return mime === 'text/html' || mime === 'application/xhtml+xml'
}
