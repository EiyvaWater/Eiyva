"use server";

import { randomInt } from "node:crypto";
import { headers } from "next/headers";
import { getPriceMap, pricingSettings } from "@/lib/catalog";
import { checkoutSchema, fieldErrors, type CheckoutErrorKey } from "@/lib/checkout/schema";
import { isDeliveryDate, kyivDate } from "@/lib/checkout/slots";
import { priceCart } from "@/lib/pricing";
import { rateLimit } from "@/lib/rate-limit";

export type OrderSummary = {
  orderNumber: string;
  goodsKop: number;
  depositKop: number;
  deliveryKop: number;
  totalKop: number;
  date: string;
  slot: string;
  phone: string;
};

export type PlaceOrderResult =
  | { ok: true; order: OrderSummary }
  | { ok: false; errors: Record<string, CheckoutErrorKey>; formError?: CheckoutErrorKey }
  | { ok: false; priceChanged: true; totalKop: number };

/**
 * Оформлення замовлення. Довіряємо лише тому, що перевірили тут:
 * поля — тією ж схемою, ціни — з каталогу на сервері (а не з браузера), дату — за київським часом.
 * Етап 5: замовлення ще НЕ зберігається (бази немає) — повертаємо номер і підсумок.
 * Етап 6: запис у базу + сповіщення менеджеру; Етап 8: онлайн-оплата.
 */
export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  if (!rateLimit(`order:${ip}`, 5, 10 * 60_000)) {
    return { ok: false, errors: {}, formError: "rateLimited" };
  }

  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const data = parsed.data;

  const now = new Date();
  if (!isDeliveryDate(data.date, now)) return { ok: false, errors: { date: "dateUnavailable" } };

  const quote = priceCart(
    data.lines,
    await getPriceMap(),
    { returnBottles: data.returnBottles },
    pricingSettings,
  );
  if (quote.unknownSkus.length > 0 || quote.lines.length === 0) {
    return { ok: false, errors: {}, formError: "unknownItems" };
  }
  if (quote.totalKop !== data.expectedTotalKop) {
    return { ok: false, priceChanged: true, totalKop: quote.totalKop };
  }

  const orderNumber = `EV-${kyivDate(now).slice(2).replaceAll("-", "")}-${randomInt(1000, 10000)}`;
  const order: OrderSummary = {
    orderNumber,
    goodsKop: quote.goodsKop,
    depositKop: quote.depositKop,
    deliveryKop: quote.deliveryKop,
    totalKop: quote.totalKop,
    date: data.date,
    slot: data.slot,
    phone: data.phone,
  };

  // Бот заповнив приховане поле — відповідаємо «успіхом», але нічого не робимо.
  if (data.website) return { ok: true, order };

  // Без персональних даних у журналі: лише номер, сума й кількість позицій.
  console.info(
    `[order] ${orderNumber} total=${quote.totalKop} items=${quote.itemCount} date=${data.date} ${data.slot}`,
  );
  return { ok: true, order };
}
