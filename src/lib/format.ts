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
