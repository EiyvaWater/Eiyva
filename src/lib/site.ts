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

  // номер з етикетки бутля
  phone: { display: "+380 98 188 58 58", href: "tel:+380981885858", placeholder: false },
  telegram: { display: "Telegram", href: "https://t.me/+380981885858", placeholder: false }, // Telegram зареєстровано на цей номер
} as const;
