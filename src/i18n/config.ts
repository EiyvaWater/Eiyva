export const locales = ["uk", "ru"] as const;

export type Locale = (typeof locales)[number];

/** Основна мова: адреси без префікса. Російська — з префіксом /ru. */
export const defaultLocale: Locale = "uk";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Підставляє значення в рядок: format("Товарів: {count}", { count: 2 }) */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
