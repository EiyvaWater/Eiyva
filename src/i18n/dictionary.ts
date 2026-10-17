import { lang } from "next/root-params";
import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./config";
import { uk, type Messages } from "./messages/uk";
import { ru } from "./messages/ru";

const dictionaries: Record<Locale, Messages> = { uk, ru };

/** Поточна мова з сегмента [lang]. Працює лише в серверних компонентах. */
export async function getLocale(): Promise<Locale> {
  // undefined — маршрут без сегмента [lang] (адмінка); там словник сайту не використовується
  const value = await lang();
  if (!value || !isLocale(value)) notFound();
  return value;
}

/** Тексти інтерфейсу для поточної мови. */
export async function getDictionary(): Promise<{ locale: Locale; t: Messages }> {
  const locale = await getLocale();
  return { locale, t: dictionaries[locale] };
}
