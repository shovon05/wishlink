/**
 * Pure privacy, redaction, and structured-address helpers.
 * Used by both server components/APIs and unit tests.
 */

export interface PublicWishlistItemInput {
  id: string
  title: string | null
  image_url: string | null
  price: string | null
  price_amount?: number | null
  price_currency?: string | null
  category: string | null
  product_url?: string | null
  priority?: 'most_wanted' | 'normal' | 'nice_to_have' | string | null
  status: 'available' | 'reserved' | 'gifted' | string
}

export interface RedactedPublicWishlistItem {
  id: string
  title: string | null
  image_url: string | null
  price: string | null
  price_amount: number | null
  price_currency: string | null
  category: string | null
  product_url: string | null
  priority: 'most_wanted' | 'normal' | 'nice_to_have'
  status: 'available' | 'reserved'
}

export function redactPublicWishlistItem(
  item: PublicWishlistItemInput,
  surpriseMode: boolean
): RedactedPublicWishlistItem | null {
  if (item.status !== 'available' && item.status !== 'reserved') {
    return null
  }

  const priority =
    item.priority === 'most_wanted' || item.priority === 'nice_to_have'
      ? item.priority
      : 'normal'

  if (surpriseMode && item.status === 'reserved') {
    return {
      id: item.id,
      title: 'Surprise Gift (Reserved)',
      image_url: null,
      price: null,
      price_amount: null,
      price_currency: null,
      category: 'Surprise',
      product_url: null,
      priority,
      status: 'reserved',
    }
  }

  return {
    id: item.id,
    title: item.title,
    image_url: item.image_url,
    price: item.price,
    price_amount: item.price_amount ?? null,
    price_currency: item.price_currency ?? null,
    category: item.category,
    product_url: item.product_url ?? null,
    priority,
    status: item.status,
  }
}

export function filterPublicWishlistItems(
  items: PublicWishlistItemInput[],
  surpriseMode: boolean
): RedactedPublicWishlistItem[] {
  const result: RedactedPublicWishlistItem[] = []
  for (const item of items) {
    const redacted = redactPublicWishlistItem(item, surpriseMode)
    if (redacted) {
      result.push(redacted)
    }
  }
  return result
}

export interface SharedFieldsConfig {
  recipient_name: boolean
  street_address: boolean
  phone: boolean
  delivery_notes: boolean
}

export const DEFAULT_SHARED_FIELDS: SharedFieldsConfig = {
  recipient_name: true,
  street_address: true,
  phone: true,
  delivery_notes: true,
}

export interface StructuredAddressInput {
  label?: string | null
  recipient_name?: string | null
  street_line_1?: string | null
  street_line_2?: string | null
  city?: string | null
  region?: string | null
  postal_code?: string | null
  country?: string | null
  phone?: string | null
  delivery_notes?: string | null
  full_address?: string | null
}

export function compileFormattedAddress(
  addr: StructuredAddressInput,
  fields: SharedFieldsConfig = DEFAULT_SHARED_FIELDS
): string {
  const street1 = addr.street_line_1?.trim() || ''
  if (!street1 && addr.full_address) {
    let compiled = addr.full_address
    if (!fields.recipient_name) {
      compiled = compiled.replace(/^Attn:.*\n?/gm, '')
    }
    if (!fields.phone) {
      compiled = compiled.replace(/\n?^Tel:.*$/gm, '')
    }
    return compiled.trim()
  }

  const lines: string[] = []
  if (fields.recipient_name && addr.recipient_name?.trim()) {
    lines.push(`Attn: ${addr.recipient_name.trim()}`)
  }
  if (street1) {
    lines.push(street1)
  }
  if (addr.street_line_2?.trim()) {
    lines.push(addr.street_line_2.trim())
  }
  const cityLine = [addr.city?.trim(), addr.region?.trim(), addr.postal_code?.trim()]
    .filter(Boolean)
    .join(', ')
  if (cityLine) {
    lines.push(cityLine)
  }
  if (addr.country?.trim()) {
    lines.push(addr.country.trim())
  }
  if (fields.phone && addr.phone?.trim()) {
    lines.push(`Tel: ${addr.phone.trim()}`)
  }
  if (fields.delivery_notes && addr.delivery_notes?.trim()) {
    lines.push(`Instructions: ${addr.delivery_notes.trim()}`)
  }
  return lines.join('\n')
}

export function buildAddressSnapshot(
  addr: StructuredAddressInput,
  fields: SharedFieldsConfig = DEFAULT_SHARED_FIELDS
) {
  return {
    label: addr.label?.trim() || 'Destination Address',
    recipient_name: fields.recipient_name ? addr.recipient_name?.trim() || null : null,
    street_line_1: addr.street_line_1?.trim() || null,
    street_line_2: addr.street_line_2?.trim() || null,
    city: addr.city?.trim() || null,
    region: addr.region?.trim() || null,
    postal_code: addr.postal_code?.trim() || null,
    country: addr.country?.trim() || null,
    phone: fields.phone ? addr.phone?.trim() || null : null,
    delivery_notes: fields.delivery_notes ? addr.delivery_notes?.trim() || null : null,
    formatted_address: compileFormattedAddress(addr, fields),
  }
}
