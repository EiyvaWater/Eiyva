import type { Metadata } from "next";
import type { Locale } from "@/i18n/config";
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
