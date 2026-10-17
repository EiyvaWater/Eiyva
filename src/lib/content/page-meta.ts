import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { plainText } from "./markup";
import { getSitePage } from "./index";
import { SITE_PAGES, type SitePageKey } from "./pages";
import { alternatesFor } from "@/lib/seo";

/** Метадані сторінки з адмінки: SEO-поля, інакше назва і початок тексту. */
export async function sitePageMetadata(key: SitePageKey): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  const page = await getSitePage(key, locale);
  const navTitle = t.nav[key];
  return {
    title: page?.seoTitle ? { absolute: page.seoTitle } : (page?.title ?? navTitle),
    description: page?.seoDescription || (page ? plainText(page.body, 160) : undefined),
    alternates: alternatesFor(locale, SITE_PAGES[key].path),
  };
}

/** Дані для показу: заголовок з бази або з меню, якщо сторінку ще не заповнили. */
export async function loadSitePage(key: SitePageKey) {
  const { locale, t } = await getDictionary();
  const page = await getSitePage(key, locale);
  return { locale, t, page, title: page?.title ?? t.nav[key] };
}
