/**
 * Дати й інтервали доставки. Чисті функції — однаково працюють у браузері й на сервері.
 * Час завжди київський (Europe/Kyiv), незалежно від часового поясу сервера чи телефона.
 * Правила: доставка на 7 днів уперед з завтрашнього дня, 4 інтервали (щодня з 9:00 до 20:00).
 * «День у день»: якщо замовлення зроблено до часу з налаштувань (типово 12:00), можна обрати й сьогодні —
 * лише ті інтервали, до кінця яких лишилося щонайменше SAME_DAY_LEAD_MINUTES.
 */

export const DELIVERY_SLOTS = ["09-11", "11-14", "14-17", "17-20"] as const;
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

/** Налаштування доставки «день у день» (зберігаються в settings під ключем SAME_DAY_KEY). */
export type SameDayRule = { enabled: boolean; /** "HH:MM" за Києвом */ cutoff: string };
export const SAME_DAY_KEY = "sameDay";
export const DEFAULT_SAME_DAY: SameDayRule = { enabled: true, cutoff: "12:00" };
/** Скільки хвилин мінімум має лишатися до кінця інтервалу, щоб його можна було обрати сьогодні. */
export const SAME_DAY_LEAD_MINUTES = 120;

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isTime(value: string): boolean {
  return TIME_RE.test(value);
}

/** Значення з бази (JSON) → правило; щось не те — типові значення. */
export function parseSameDayRule(value: unknown): SameDayRule {
  if (!value || typeof value !== "object") return DEFAULT_SAME_DAY;
  const v = value as Record<string, unknown>;
  return {
    enabled: typeof v.enabled === "boolean" ? v.enabled : DEFAULT_SAME_DAY.enabled,
    cutoff: typeof v.cutoff === "string" && isTime(v.cutoff) ? v.cutoff : DEFAULT_SAME_DAY.cutoff,
  };
}

/** Хвилини від початку доби за київським часом. */
export function kyivMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Чи ще можна замовити на сьогодні (до часу з налаштувань). */
export function sameDayOpen(now: Date, rule: SameDayRule): boolean {
  return rule.enabled && kyivMinutes(now) < timeToMinutes(rule.cutoff);
}

/** Інтервали, доступні на дату. Сьогодні — лише якщо діє «день у день» і до кінця інтервалу вистачає часу. */
export function slotsFor(date: string, now: Date, rule: SameDayRule): DeliverySlot[] {
  if (date !== kyivDate(now)) return [...DELIVERY_SLOTS];
  if (!sameDayOpen(now, rule)) return [];
  const minutes = kyivMinutes(now);
  return DELIVERY_SLOTS.filter((slot) => Number(slot.split("-")[1]) * 60 - minutes >= SAME_DAY_LEAD_MINUTES);
}

/** Доступні дати доставки: сьогодні (якщо встигаємо) + від завтра на DELIVERY_DAYS_AHEAD днів. */
export function deliveryDates(
  now: Date,
  rule: SameDayRule = { ...DEFAULT_SAME_DAY, enabled: false },
  days = DELIVERY_DAYS_AHEAD,
): string[] {
  const today = kyivDate(now);
  const later = Array.from({ length: days }, (_, i) => addDays(today, i + 1));
  return slotsFor(today, now, rule).length > 0 ? [today, ...later] : later;
}

export function isDeliveryDate(date: string, now: Date, rule?: SameDayRule): boolean {
  return deliveryDates(now, rule).includes(date);
}

/** Повна перевірка вибору клієнта: дата в межах і інтервал на цю дату ще доступний. */
export function isDeliverySlot(date: string, slot: string, now: Date, rule: SameDayRule): boolean {
  return isDeliveryDate(date, now, rule) && (slotsFor(date, now, rule) as string[]).includes(slot);
}

/** "09-11" → "09:00–11:00" */
export function slotLabel(slot: string): string {
  const [from, to] = slot.split("-");
  return `${from}:00–${to}:00`;
}

// ───────────── Прострочені замовлення (адмінка) ─────────────

/** Статуси, у яких замовлення ще чекає доставки. */
export const OPEN_ORDER_STATUSES = ["NEW", "CONFIRMED", "DELIVERING"] as const;

/** Інтервали сьогоднішнього дня, що вже закінчились. */
export function passedSlots(now: Date): DeliverySlot[] {
  const minutes = kyivMinutes(now);
  return DELIVERY_SLOTS.filter((slot) => Number(slot.split("-")[1]) * 60 <= minutes);
}

/**
 * Прострочене: замовлення ще не доставлене й не скасоване, а його інтервал уже закінчився
 * (за київським часом). deliveryDate — календарна дата (зберігається як північ UTC).
 */
export function isOverdue(order: { status: string; deliveryDate: Date; slot: string }, now: Date): boolean {
  if (!(OPEN_ORDER_STATUSES as readonly string[]).includes(order.status)) return false;
  const day = order.deliveryDate.toISOString().slice(0, 10);
  const today = kyivDate(now);
  if (day !== today) return day < today;
  const end = Number(order.slot.split("-")[1]);
  return Number.isFinite(end) && end * 60 <= kyivMinutes(now);
}
