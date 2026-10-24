import { routes } from "@/lib/routes";

/**
 * Сторінки з постійною адресою, текст яких зберігається в базі (таблиця site_pages).
 * «Про нас» тепер оформлена в коді (app/[lang]/pro-nas) — її запис у базі сайт не використовує.
 */
export const SITE_PAGES = {
  about: { path: routes.about, label: "Про нас" },
  contacts: { path: routes.contacts, label: "Контакти" },
  privacy: { path: routes.privacy, label: "Політика конфіденційності" },
  terms: { path: routes.terms, label: "Умови купівлі та повернення" },
} as const;

export type SitePageKey = keyof typeof SITE_PAGES;

export function isSitePageKey(key: string): key is SitePageKey {
  return Object.hasOwn(SITE_PAGES, key);
}

/**
 * Сторінки, тексти яких у коді, але заголовок і опис для Google можна змінити в адмінці (таблиця seo_meta).
 * Товари беруть назву й короткий опис з картки товару; статті й сторінки вище мають SEO-поля у своїй формі.
 */
export const SEO_PAGES: ReadonlyArray<{ path: string; label: string }> = [
  { path: routes.home, label: "Головна" },
  { path: routes.catalog, label: "Каталог" },
  { path: routes.deliveryHome, label: "Доставка додому" },
  { path: routes.deliveryOffice, label: "Доставка в офіс" },
  { path: routes.deliveryPayment, label: "Доставка і оплата" },
  { path: routes.zones, label: "Зони доставки" },
  { path: routes.promotions, label: "Акції" },
  { path: routes.blog, label: "Блог" },
  { path: routes.about, label: "Про нас" },
];

export function isSeoPath(path: string): boolean {
  return SEO_PAGES.some((p) => p.path === path);
}
