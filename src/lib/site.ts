/**
 * Дані компанії та товару.
 * УВАГА: усі значення з placeholder: true — ЗАГЛУШКИ. Їх треба замінити реальними
 * до запуску (на Етапі 6 вони переїдуть у базу даних і редагуватимуться в адмінці).
 */
export const site = {
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  /** Індексація пошуковиками вимкнена, доки SITE_INDEXING не стане "true" (перед запуском). */
  indexing: process.env.SITE_INDEXING === "true",
  copyrightYear: 2026,

  phone: { display: "+380 44 000 00 00", href: "tel:+380440000000", placeholder: true },
  telegram: { display: "@aisberg_water", href: "https://t.me/aisberg_water", placeholder: true },
} as const;

export const featuredProduct = {
  sku: "AISBERG-19",
  volumeLiters: 19,
  /** Ціна в копійках. ЗАГЛУШКА. */
  priceKop: 15000,
  /** Застава за бутель у копійках. ЗАГЛУШКА. */
  depositKop: 25000,
  placeholder: true,
} as const;
