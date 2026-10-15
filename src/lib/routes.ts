import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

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
  if (first && first !== defaultLocale && isLocale(first)) {
    return { locale: first, path: `/${rest.join("/")}` };
  }
  return { locale: defaultLocale, path: pathname || "/" };
}
