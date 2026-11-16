/**
 * Wishlink Global Currency & Number Formatting System
 * Conforms to ISO 4217 currency standards and utilizes native Intl.NumberFormat.
 */

export interface CurrencyConfig {
  code: string
  symbol: string
  name: string
  decimals: number
  locales: string[]
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, locales: ['en-US'] },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, locales: ['de-DE', 'fr-FR', 'en-IE'] },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, locales: ['en-GB'] },
  BDT: { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', decimals: 2, locales: ['bn-BD', 'en-BD'] },
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2, locales: ['en-IN', 'hi-IN'] },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimals: 0, locales: ['ja-JP'] },
  CAD: { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', decimals: 2, locales: ['en-CA', 'fr-CA'] },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimals: 2, locales: ['en-AU'] },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimals: 2, locales: ['en-SG'] },
  AED: { code: 'AED', symbol: 'AED', name: 'UAE Dirham', decimals: 2, locales: ['ar-AE', 'en-AE'] },
}

/**
 * Formats a numeric price amount with its ISO 4217 currency code using Intl.NumberFormat.
 */
export function formatCurrencyAmount(
  amount: number | null | undefined,
  currencyCode: string = 'USD',
  locale: string = 'en-US'
): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return ''
  }

  const normalizedCode = currencyCode.toUpperCase().trim()
  const config = SUPPORTED_CURRENCIES[normalizedCode]

  try {
    const formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: normalizedCode,
      minimumFractionDigits: config ? config.decimals : 2,
      maximumFractionDigits: config ? config.decimals : 2,
    })
    return formatter.format(amount)
  } catch {
    // Graceful fallback for non-standard currency codes
    return `${normalizedCode} ${amount.toFixed(2)}`
  }
}

/**
 * Intelligent price parser that extracts numeric values and infers currency
 * without corrupting international decimal and thousand conventions.
 */
export function parsePriceString(rawInput: string | null | undefined): {
  amount: number | null
  currency: string
  rawText: string
} {
  if (!rawInput || typeof rawInput !== 'string') {
    return { amount: null, currency: 'USD', rawText: '' }
  }

  const rawText = rawInput.trim()
  let currency = 'USD'

  // Detect currency from symbols or tokens
  const upper = rawText.toUpperCase()
  if (upper.includes('BDT') || rawText.includes('৳') || upper.includes('TAKA')) {
    currency = 'BDT'
  } else if (upper.includes('EUR') || rawText.includes('€')) {
    currency = 'EUR'
  } else if (upper.includes('GBP') || rawText.includes('£')) {
    currency = 'GBP'
  } else if (upper.includes('INR') || rawText.includes('₹') || upper.includes('RS')) {
    currency = 'INR'
  } else if (upper.includes('JPY') || rawText.includes('¥')) {
    currency = 'JPY'
  } else if (upper.includes('CAD') || rawText.includes('C$')) {
    currency = 'CAD'
  } else if (upper.includes('AUD') || rawText.includes('A$')) {
    currency = 'AUD'
  } else if (upper.includes('SGD') || rawText.includes('S$')) {
    currency = 'SGD'
  } else if (upper.includes('AED') || upper.includes('DIRHAM')) {
    currency = 'AED'
  }

  // Extract numeric part while handling decimal vs grouping commas
  // e.g. "1,299.99" vs "1.299,99" vs "1299"
  let sanitized = rawText.replace(/[^0-9.,]/g, '')
  if (!sanitized) {
    return { amount: null, currency, rawText }
  }

  // Handle German/European "1.299,99" format
  if (sanitized.includes(',') && sanitized.includes('.')) {
    if (sanitized.indexOf('.') < sanitized.indexOf(',')) {
      // European: 1.299,99 -> 1299.99
      sanitized = sanitized.replace(/\./g, '').replace(',', '.')
    } else {
      // Standard: 1,299.99 -> 1299.99
      sanitized = sanitized.replace(/,/g, '')
    }
  } else if (sanitized.includes(',')) {
    // If comma is followed by exactly 2 digits at the end, treat as decimal
    const parts = sanitized.split(',')
    if (parts.length === 2 && parts[1].length === 2) {
      sanitized = parts[0] + '.' + parts[1]
    } else {
      sanitized = sanitized.replace(/,/g, '')
    }
  }

  const parsedNumber = parseFloat(sanitized)
  const amount = !isNaN(parsedNumber) && parsedNumber >= 0 ? parsedNumber : null

  return {
    amount,
    currency,
    rawText,
  }
}
