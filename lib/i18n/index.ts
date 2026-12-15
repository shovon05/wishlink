/**
 * Wishlink Internationalization (i18n) Architecture
 * Provides clean, lightweight localization for English (default) and Bangla (bn).
 */

export type SupportedLocale = 'en' | 'bn'

export const dictionaries = {
  en: {
    nav: {
      about: 'About',
      demo: 'Sandbox Preview',
      signIn: 'Sign In',
      getStarted: 'Get Started',
      dashboard: 'Dashboard',
      signOut: 'Sign Out',
    },
    hero: {
      tagline: 'Universal registry · Per-request address privacy',
      headline: 'One link for everything you want.',
      headlineAccent: 'Your home address stays 100% private.',
      subheading:
        'Create a universal wishlist with items from any shop in the world. Friends can reserve gifts without double-buying, and we protect your privacy with per-request delivery approvals.',
      createCta: 'Create Your Free Wishlink',
      howItWorks: 'See How It Works',
      microCopy: 'Free forever · No app download required · Setup in under 60 seconds',
    },
    common: {
      reserveGift: 'Reserve Gift',
      claimed: 'Claimed',
      available: 'Available',
      gifted: 'Gifted',
      default: 'Default',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      loading: 'Loading...',
      surpriseModeActive: 'Surprise Mode Active',
      surpriseGift: 'Surprise Gift (Reserved)',
    },
  },
  bn: {
    nav: {
      about: 'আমাদের সম্পর্কে',
      demo: 'স্যান্ডবক্স প্রিভিউ',
      signIn: 'সাইন ইন',
      getStarted: 'শুরু করুন',
      dashboard: 'ড্যাশবোর্ড',
      signOut: 'লগআউট',
    },
    hero: {
      tagline: 'ইউনিভার্সাল উইশলিস্ট · জিরো-অ্যাড্রেস লিক প্রাইভেসি',
      headline: 'আপনার পছন্দের সব উপহার এক লিংকে।',
      headlineAccent: 'আপনার ঠিকানা থাকবে সম্পূর্ণ গোপন।',
      subheading:
        'বিশ্বের যেকোনো ই-কমার্স সাইট থেকে আপনার পছন্দের উপহার যোগ করুন। উপহারের পুনরাবৃত্তি রোধ হবে এবং আপনি অনুমোদন না করা পর্যন্ত আপনার ঠিকানা কেউ দেখতে পারবে না।',
      createCta: 'ফ্রি উইশলিস্ট তৈরি করুন',
      howItWorks: 'কীভাবে কাজ করে দেখুন',
      microCopy: 'আজীবন ফ্রি · কোনো অ্যাপ ইন্সটল করতে হবে না · মাত্র ৬০ সেকেন্ডে প্রস্তুত',
    },
    common: {
      reserveGift: 'উপহার বুক করুন',
      claimed: 'বুক করা হয়েছে',
      available: 'উপলব্ধ',
      gifted: 'উপহার প্রাপ্ত',
      default: 'ডিফল্ট',
      save: 'সংরক্ষণ',
      cancel: 'বাতিল',
      delete: 'মুছুন',
      loading: 'লোড হচ্ছে...',
      surpriseModeActive: 'সারপ্রাইজ মোড সক্রিয়',
      surpriseGift: 'সারপ্রাইজ উপহার (বুক করা)',
    },
  },
} as const

export function getDictionary(locale: SupportedLocale = 'en') {
  return dictionaries[locale] || dictionaries.en
}
