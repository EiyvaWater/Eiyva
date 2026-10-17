import type { Locale } from "@/i18n/config";

const intlLocale: Record<Locale, string> = { uk: "uk-UA", ru: "ru-RU" };

/** Гроші зберігаються в копійках: 15000 → "150 грн", 15050 → "150,50 грн". */
export function formatMoney(kop: number, locale: Locale): string {
  const whole = kop % 100 === 0;
  const amount = new Intl.NumberFormat(intlLocale[locale], {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(kop / 100);
  return `${amount} грн`;
}

/** Дата для людей: «17 жовтня 2026». Рядок "2026-10-17" — календарна дата, Date — момент часу (за Києвом). */
export function formatDate(value: Date | string, locale: Locale): string {
  const isDay = typeof value === "string";
  return new Intl.DateTimeFormat(intlLocale[locale], {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: isDay ? "UTC" : "Europe/Kyiv",
  }).format(isDay ? new Date(`${value}T00:00:00Z`) : value);
}
