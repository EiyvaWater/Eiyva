// відносний шлях — щоб файл можна було тестувати через node --test (без аліасу @/)
import { defaultLocale, isLocale, type Locale } from "../i18n/config.ts";

/**
 * Адреси сторінок (однакові для обох мов, різниться лише префікс /ru).
 * Сторінки, яких ще немає, відкриють 404 — вони з'являться на наступних етапах.
 */
export const routes = {
  home: "/",
  catalog: "/katalog",
  deliveryHome: "/dostavka-vody-dodomu",
  deliveryOffice: "/dostavka-vody-v-ofis",
  deliveryPayment: "/dostavka-i-oplata",
  zones: "/zony-dostavky",
  promotions: "/aktsii",
  about: "/pro-nas",
  contacts: "/kontakty",
  blog: "/blog",
  cart: "/koshyk",
  checkout: "/oformlennia",
  /** Сторінка замовлення за секретним токеном: /zamovlennia/<token> */
  order: "/zamovlennia",
  account: "/kabinet",
  privacy: "/polityka-konfidentsiinosti",
  terms: "/umovy-kupivli",
} as const;

export type RouteKey = keyof typeof routes;

/** "/katalog" + "ru" → "/ru/katalog"; для української — без префікса. */
export function localizePath(locale: Locale, path: string): string {
  if (locale === defaultLocale) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Розбирає зовнішню адресу на мову і шлях: "/ru/katalog" → { ru, "/katalog" }. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const [, first, ...rest] = pathname.split("/");
  // Префікс мови за замовчуванням ("/uk/…") теж знімаємо: на Vercel usePathname() інколи повертає
  // внутрішню адресу після rewrite, і без цього перемикач вів на "/ru/uk".
  if (first && isLocale(first)) {
    return { locale: first, path: `/${rest.join("/")}` };
  }
  return { locale: defaultLocale, path: pathname || "/" };
}
