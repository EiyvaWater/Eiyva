import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";
import { getSeoMeta } from "@/lib/content";
import { localizePath } from "./routes";

/** canonical + hreflang uk/ru/x-default для сторінки. */
export function alternatesFor(locale: Locale, path: string): Metadata["alternates"] {
  return {
    canonical: localizePath(locale, path),
    languages: {
      uk: localizePath("uk", path),
      ru: localizePath("ru", path),
      "x-default": localizePath("uk", path),
    },
  };
}

/**
 * Метадані сторінки з текстами за замовчуванням із коду, які можна перекрити в адмінці (Контент → SEO).
 * Заголовок з адмінки показується як є (повністю, без « — Eiyva» в кінці).
 */
export async function seoMetadata(
  locale: Locale,
  path: string,
  fallback: { title: Metadata["title"]; description: string },
): Promise<Metadata> {
  const custom = await getSeoMeta(path, locale);
  return {
    title: custom.title ? { absolute: custom.title } : fallback.title,
    description: custom.description || fallback.description,
    alternates: alternatesFor(locale, path),
  };
}
