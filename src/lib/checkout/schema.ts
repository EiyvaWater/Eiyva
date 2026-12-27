import { z } from "zod";
import { DELIVERY_SLOTS } from "./slots.ts";

// без new Function(): захисний заголовок CSP його забороняє, перевірка працює так само
z.config({ jitless: true });

/**
 * Дані форми оформлення — одна схема для браузера (підказки під полями) і сервера (перевірка, якій довіряємо).
 * Тексти помилок — ключі з messages.checkout.errors, переклад робить форма.
 */

/** Будь-який запис українського мобільного → 9 цифр після +380 (або null). */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("380")) digits = digits.slice(3);
  else if (digits.length === 10 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[1-9]\d{8}$/.test(digits) ? digits : null;
}

/** "671234567" → "67 123 45 67" (для показу в полі). */
export function formatPhoneDigits(digits: string): string {
  const d = digits.replace(/\D/g, "").slice(0, 9);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
}

const text = (max: number) => z.string().trim().max(max, "tooLong");

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "nameShort").max(60, "tooLong"),
  phone: z.string().transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "phone" });
      return z.NEVER;
    }
    return phone;
  }),
  customerType: z.enum(["home", "office"]),
  company: text(100).default(""),
  street: z.string().trim().min(2, "required").max(120, "tooLong"),
  house: z.string().trim().min(1, "required").max(20, "tooLong"),
  apartment: text(20).default(""),
  entrance: text(10).default(""),
  floor: text(10).default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date"),
  slot: z.enum(DELIVERY_SLOTS, { message: "slot" }),
  // Онлайн-оплата (LiqPay) з'явиться на Етапі 8; поки що лише при отриманні
  payment: z.enum(["cash", "online"], { message: "payment" }),
  comment: text(500).default(""),
  consent: z.literal(true, { message: "consent" }),
  lines: z
    .array(z.object({ sku: z.string().max(40), qty: z.number().int().min(1).max(99) }))
    .min(1, "emptyCart")
    .max(30, "emptyCart"),
  returnBottles: z.number().int().min(0).max(99).default(0),
  /** Сума, яку бачив клієнт. Якщо серверна відрізняється — попросимо підтвердити нову. */
  expectedTotalKop: z.number().int().min(0),
  /** Випадковий ключ форми: повторне натискання «Підтвердити» не створить друге замовлення. */
  idempotencyKey: z.string().regex(/^[A-Za-z0-9-]{16,64}$/, "server"),
  /** Пастка для ботів: людина це поле не бачить і не заповнює. */
  website: z.string().max(200).default(""),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

export type CheckoutErrorKey =
  | "required"
  | "nameShort"
  | "tooLong"
  | "phone"
  | "date"
  | "dateUnavailable"
  | "slot"
  | "payment"
  | "consent"
  | "emptyCart"
  | "unknownItems"
  | "rateLimited"
  | "slotFull"
  | "slotUnavailable"
  | "onlineUnavailable"
  | "server";

/** Помилки zod → { поле: ключ помилки } (перша помилка для кожного поля). */
export function fieldErrors(error: z.ZodError): Record<string, CheckoutErrorKey> {
  const out: Record<string, CheckoutErrorKey> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    if (out[field]) continue;
    const known = issue.message as CheckoutErrorKey;
    out[field] = KNOWN.has(known) ? known : field === "lines" ? "emptyCart" : "required";
  }
  return out;
}

const KNOWN = new Set<string>([
  "required",
  "nameShort",
  "tooLong",
  "phone",
  "date",
  "dateUnavailable",
  "slot",
  "payment",
  "consent",
  "emptyCart",
  "unknownItems",
  "rateLimited",
  "slotFull",
  "onlineUnavailable",
  "server",
]);
