export type CategoryPaletteId = 'coral' | 'rose' | 'earth' | 'teal' | 'neutral'

export interface CategoryThemeConfig {
  id: CategoryPaletteId
  name: string
  label: string
  primary: string
  secondary: string
  supporting?: string
  bgAccent: string
  badgeClass: string
  borderAccentClass: string
  headerPillClass: string
  dotClass: string
}

export const CATEGORY_PALETTES: Record<CategoryPaletteId, CategoryThemeConfig> = {
  // Palette 01: Coral / Sunset (food, gifts, lifestyle, creative products, seasonal)
  coral: {
    id: 'coral',
    name: 'Coral / Sunset',
    label: 'Lifestyle & Gifts',
    primary: '#FF9A86',
    secondary: '#FFB399',
    supporting: '#FFD7A6',
    bgAccent: '#FFF0BD',
    badgeClass:
      'bg-[#FFF0BD]/80 dark:bg-[#3D221A] text-[#8C3A27] dark:text-[#FFAE9C] border-[#FFD7A6] dark:border-[#5E2F23]',
    borderAccentClass: 'hover:border-[#FF9A86] dark:hover:border-[#FF9A86]/70',
    headerPillClass:
      'bg-[#FFF5EA] dark:bg-[#2A1813] text-[#A8452D] dark:text-[#FFB399] border-[#FFD7A6]/70 dark:border-[#5E2F23]',
    dotClass: 'bg-[#FF9A86]',
  },

  // Palette 02: Blush / Rose (beauty, skincare, fashion, personal care, wellness, style)
  rose: {
    id: 'rose',
    name: 'Blush / Rose',
    label: 'Beauty & Wellness',
    primary: '#E2B4BE',
    secondary: '#F7D6CF',
    bgAccent: '#FFF5F4',
    badgeClass:
      'bg-[#FFF5F4] dark:bg-[#2C1920] text-[#7A3E4D] dark:text-[#F3CAD2] border-[#F7D6CF] dark:border-[#5A2D3A]',
    borderAccentClass: 'hover:border-[#E2B4BE] dark:hover:border-[#E2B4BE]/70',
    headerPillClass:
      'bg-[#FFF5F4] dark:bg-[#24141A] text-[#8A4456] dark:text-[#F7D6CF] border-[#F7D6CF]/70 dark:border-[#5A2D3A]',
    dotClass: 'bg-[#E2B4BE]',
  },

  // Palette 03: Forest / Earth (organic, home & living, garden, nature, outdoor, kitchenware, bedding)
  earth: {
    id: 'earth',
    name: 'Forest / Earth',
    label: 'Home & Living',
    primary: '#1D3B2F',
    secondary: '#7E8C69',
    supporting: '#C7B48A',
    bgAccent: '#F4F0E5',
    badgeClass:
      'bg-[#F4F0E5] dark:bg-[#162720] text-[#1D3B2F] dark:text-[#A9B896] border-[#C7B48A]/50 dark:border-[#2C483B]',
    borderAccentClass: 'hover:border-[#7E8C69] dark:hover:border-[#7E8C69]/70',
    headerPillClass:
      'bg-[#F4F0E5] dark:bg-[#13201A] text-[#1D3B2F] dark:text-[#B6C4A5] border-[#C7B48A]/70 dark:border-[#2C483B]',
    dotClass: 'bg-[#7E8C69]',
  },

  // Palette 04: Deep Teal / Emerald (electronics, technology, sports, accessories, equipment, audio)
  teal: {
    id: 'teal',
    name: 'Deep Teal / Emerald',
    label: 'Tech & Equipment',
    primary: '#0A2328',
    secondary: '#125450',
    supporting: '#8BBB93',
    bgAccent: '#E8F5F1',
    badgeClass:
      'bg-[#E8F5F1] dark:bg-[#0E2526] text-[#0A4740] dark:text-[#8BBB93] border-[#8BBB93]/40 dark:border-[#1F4C47]',
    borderAccentClass: 'hover:border-[#29835F] dark:hover:border-[#29835F]/70',
    headerPillClass:
      'bg-[#E8F5F1] dark:bg-[#0B1D20] text-[#0A4740] dark:text-[#A1D2A9] border-[#8BBB93]/60 dark:border-[#1F4C47]',
    dotClass: 'bg-[#29835F]',
  },

  // Fallback: Primary Brand Luxury Neutral (All Gifts, Uncategorized, Other)
  neutral: {
    id: 'neutral',
    name: 'Classic Luxury Neutral',
    label: 'General Registry',
    primary: '#1D3B2F',
    secondary: '#7E8C69',
    supporting: '#C7B48A',
    bgAccent: '#F4F0E5',
    badgeClass:
      'bg-[#F4F0E5] dark:bg-[#162920] text-[#1D3B2F] dark:text-[#F4F0E5] border-[#DFD7C2] dark:border-[#23392E]',
    borderAccentClass: 'hover:border-[#7E8C69] dark:hover:border-[#7E8C69]/70',
    headerPillClass:
      'bg-[#F4F0E5] dark:bg-[#14251D] text-[#1D3B2F] dark:text-[#C7B48A] border-[#DFD7C2]/70 dark:border-[#23392E]',
    dotClass: 'bg-[#7E8C69]',
  },
}

/**
 * Maps any category title (or freeform user string) to one of the 4 reference palettes.
 */
export function getCategoryTheme(categoryName: string | null | undefined): CategoryThemeConfig {
  if (!categoryName) return CATEGORY_PALETTES.neutral

  const normalized = categoryName.trim().toLowerCase()

  // Palette 01: Coral / Sunset
  // food, gifts, lifestyle, creative products, seasonal
  if (
    normalized.includes('food') ||
    normalized.includes('gift') ||
    normalized.includes('lifestyle') ||
    normalized.includes('creative') ||
    normalized.includes('season') ||
    normalized.includes('experience') ||
    normalized.includes('celebration') ||
    normalized.includes('party') ||
    normalized.includes('coffee') ||
    normalized.includes('wine')
  ) {
    return CATEGORY_PALETTES.coral
  }

  // Palette 02: Blush / Rose
  // beauty, skincare, fashion, personal care, wellness, style
  if (
    normalized.includes('beauty') ||
    normalized.includes('skin') ||
    normalized.includes('fashion') ||
    normalized.includes('care') ||
    normalized.includes('wellness') ||
    normalized.includes('style') ||
    normalized.includes('apparel') ||
    normalized.includes('jewelry') ||
    normalized.includes('perfume') ||
    normalized.includes('fragrance') ||
    normalized.includes('spa')
  ) {
    return CATEGORY_PALETTES.rose
  }

  // Palette 03: Forest / Earth
  // organic, home & living, garden, nature, outdoor, kitchenware, bedding
  if (
    normalized.includes('home') ||
    normalized.includes('living') ||
    normalized.includes('garden') ||
    normalized.includes('nature') ||
    normalized.includes('outdoor') ||
    normalized.includes('kitchen') ||
    normalized.includes('bedding') ||
    normalized.includes('furniture') ||
    normalized.includes('organic') ||
    normalized.includes('decor') ||
    normalized.includes('plants') ||
    normalized.includes('ceramic') ||
    normalized.includes('cookware') ||
    normalized.includes('tableware')
  ) {
    return CATEGORY_PALETTES.earth
  }

  // Palette 04: Deep Teal / Emerald
  // electronics, technology, sports, accessories, equipment, audio
  if (
    normalized.includes('tech') ||
    normalized.includes('electron') ||
    normalized.includes('audio') ||
    normalized.includes('sport') ||
    normalized.includes('equipment') ||
    normalized.includes('gadget') ||
    normalized.includes('computer') ||
    normalized.includes('phone') ||
    normalized.includes('fitness') ||
    normalized.includes('camera') ||
    normalized.includes('hardware')
  ) {
    return CATEGORY_PALETTES.teal
  }

  return CATEGORY_PALETTES.neutral
}
