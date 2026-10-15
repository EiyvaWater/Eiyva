/**
 * Дати й інтервали доставки. Чисті функції — однаково працюють у браузері й на сервері.
 * Час завжди київський (Europe/Kyiv), незалежно від часового поясу сервера чи телефона.
 * ЗАГЛУШКА правил: доставка з завтрашнього дня на 7 днів уперед, 4 інтервали. На Етапі 6–7 —
 * з налаштувань в адмінці (вихідні, ліміти машин, зони).
 */

export const DELIVERY_SLOTS = ["08-11", "11-14", "14-17", "17-20"] as const;
export type DeliverySlot = (typeof DELIVERY_SLOTS)[number];

export const DELIVERY_DAYS_AHEAD = 7;
export const TIME_ZONE = "Europe/Kyiv";

/** Дата в Києві у форматі yyyy-mm-dd. */
export function kyivDate(at: Date): string {
  // en-CA дає саме yyyy-mm-dd
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

/** "2026-10-14" + 1 → "2026-10-15" (календарна арифметика без часових поясів). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Доступні дати доставки: від завтра на DELIVERY_DAYS_AHEAD днів. */
export function deliveryDates(now: Date, days = DELIVERY_DAYS_AHEAD): string[] {
  const today = kyivDate(now);
  return Array.from({ length: days }, (_, i) => addDays(today, i + 1));
}

export function isDeliveryDate(date: string, now: Date): boolean {
  return deliveryDates(now).includes(date);
}

/** "08-11" → "08:00–11:00" */
export function slotLabel(slot: string): string {
  const [from, to] = slot.split("-");
  return `${from}:00–${to}:00`;
}
