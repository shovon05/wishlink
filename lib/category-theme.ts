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

/**
 * Category Palette System mapped cleanly onto Wishlink's 5-Color Design System:
 *   #233C4B (Blue Dianne) · #FF7D2D (Crusta) · #FAC846 (Bright Sun)
 *   #A0C382 (Olivine)     · #5F9B8C (Patina)
 * All badge foreground/background pairs meet WCAG 2.2 AA contrast in Day & Night modes.
 */
export const CATEGORY_PALETTES: Record<CategoryPaletteId, CategoryThemeConfig> = {
  // Crusta Tangerine — Lifestyle, Food, Celebrations & Experiences
  coral: {
    id: 'coral',
    name: 'Crusta Tangerine',
    label: 'Lifestyle & Gifts',
    primary: '#FF7D2D',
    secondary: '#FAC846',
    supporting: '#233C4B',
    bgAccent: '#FFF1E6',
    badgeClass:
      'bg-[#FFF1E6] dark:bg-[#352116] text-[#B84204] dark:text-[#FFA268] border-[#FF7D2D]/40 dark:border-[#FF7D2D]/45',
    borderAccentClass: 'hover:border-[#FF7D2D] dark:hover:border-[#FF7D2D]/75',
    headerPillClass:
      'bg-[#FFF1E6] dark:bg-[#2A1B12] text-[#B84204] dark:text-[#FF9E62] border-[#FF7D2D]/40 dark:border-[#FF7D2D]/45',
    dotClass: 'bg-[#FF7D2D]',
  },

  // Bright Sun Amber — Beauty, Style, Wellness & Personal Care
  rose: {
    id: 'rose',
    name: 'Bright Sun',
    label: 'Style & Wellness',
    primary: '#FAC846',
    secondary: '#FF7D2D',
    supporting: '#233C4B',
    bgAccent: '#FFF8DF',
    badgeClass:
      'bg-[#FFF6D6] dark:bg-[#2E2815] text-[#233C4B] dark:text-[#FAC846] border-[#FAC846]/70 dark:border-[#FAC846]/45',
    borderAccentClass: 'hover:border-[#E5AE24] dark:hover:border-[#FAC846]/75',
    headerPillClass:
      'bg-[#FFF8DF] dark:bg-[#262111] text-[#233C4B] dark:text-[#FAC846] border-[#FAC846]/65 dark:border-[#FAC846]/45',
    dotClass: 'bg-[#FAC846]',
  },

  // Olivine Sage — Home, Kitchen, Living & Botanical Goods
  earth: {
    id: 'earth',
    name: 'Olivine Sage',
    label: 'Home & Living',
    primary: '#A0C382',
    secondary: '#5F9B8C',
    supporting: '#233C4B',
    bgAccent: '#EEF5E7',
    badgeClass:
      'bg-[#EEF5E7] dark:bg-[#1C2F23] text-[#233C4B] dark:text-[#B4D498] border-[#A0C382]/65 dark:border-[#A0C382]/45',
    borderAccentClass: 'hover:border-[#7EA75C] dark:hover:border-[#A0C382]/75',
    headerPillClass:
      'bg-[#EEF5E7] dark:bg-[#17281D] text-[#233C4B] dark:text-[#B4D498] border-[#A0C382]/65 dark:border-[#A0C382]/45',
    dotClass: 'bg-[#A0C382]',
  },

  // Patina Teal — Tech, Audio, Sports & Gear
  teal: {
    id: 'teal',
    name: 'Patina Teal',
    label: 'Tech & Equipment',
    primary: '#5F9B8C',
    secondary: '#233C4B',
    supporting: '#A0C382',
    bgAccent: '#E8F3F0',
    badgeClass:
      'bg-[#E8F3F0] dark:bg-[#173134] text-[#233C4B] dark:text-[#84C2B3] border-[#5F9B8C]/50 dark:border-[#5F9B8C]/45',
    borderAccentClass: 'hover:border-[#5F9B8C] dark:hover:border-[#5F9B8C]/80',
    headerPillClass:
      'bg-[#E8F3F0] dark:bg-[#142A2D] text-[#233C4B] dark:text-[#84C2B3] border-[#5F9B8C]/50 dark:border-[#5F9B8C]/45',
    dotClass: 'bg-[#5F9B8C]',
  },

  // Blue Dianne Neutral — Books, General & Custom Wishes
  neutral: {
    id: 'neutral',
    name: 'Blue Dianne',
    label: 'General Registry',
    primary: '#233C4B',
    secondary: '#5F9B8C',
    supporting: '#FAC846',
    bgAccent: '#EAF0F0',
    badgeClass:
      'bg-[#EAF0F0] dark:bg-[#1E3340] text-[#233C4B] dark:text-[#DCE6E8] border-[#233C4B]/20 dark:border-[#395B70]',
    borderAccentClass: 'hover:border-[#5F9B8C] dark:hover:border-[#5F9B8C]/75',
    headerPillClass:
      'bg-[#EAF0F0] dark:bg-[#1A2D38] text-[#233C4B] dark:text-[#DCE6E8] border-[#233C4B]/20 dark:border-[#395B70]',
    dotClass: 'bg-[#233C4B] dark:bg-[#7DB9AA]',
  },
}

/**
 * Maps any category title (or freeform user string) to one of the 5 palette categories.
 */
export function getCategoryTheme(categoryName: string | null | undefined): CategoryThemeConfig {
  if (!categoryName) return CATEGORY_PALETTES.neutral

  const normalized = categoryName.trim().toLowerCase()

  // Crusta Tangerine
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

  // Bright Sun Amber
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

  // Olivine Sage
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

  // Patina Teal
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
