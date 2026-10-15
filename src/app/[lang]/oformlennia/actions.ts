"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { isLocale } from "@/i18n/config";
import { checkoutSchema, fieldErrors, type CheckoutErrorKey } from "@/lib/checkout/schema";
import { isDeliveryDate } from "@/lib/checkout/slots";
import { notifyNewOrder } from "@/lib/notify/telegram";
import { createOrder } from "@/lib/orders";
import { log } from "@/lib/log";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export type PlaceOrderResult =
  | { ok: true; token: string }
  | { ok: false; errors: Record<string, CheckoutErrorKey>; formError?: CheckoutErrorKey }
  | { ok: false; priceChanged: true; totalKop: number };

/**
 * Оформлення замовлення. Довіряємо лише тому, що перевірили тут:
 * поля — тією ж схемою, ціни — з бази, дату — за київським часом, інтервал — за лімітом у базі.
 * Після успіху браузер переходить на сторінку замовлення за секретним токеном.
 */
export async function placeOrder(input: unknown, localeInput: string): Promise<PlaceOrderResult> {
  const locale = isLocale(localeInput) ? localeInput : "uk";
  const ip = clientIp(await headers());
  if (!(await rateLimit(`order:ip:${ip}`, 5, 10 * 60_000))) {
    return { ok: false, errors: {}, formError: "rateLimited" };
  }

  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const data = parsed.data;

  // Бот заповнив приховане поле — нічого не створюємо.
  if (data.website) return { ok: false, errors: {}, formError: "server" };

  if (!isDeliveryDate(data.date, new Date())) return { ok: false, errors: { date: "dateUnavailable" } };

  try {
    const result = await createOrder(data, { locale });
    if (!result.ok) {
      if (result.reason === "priceChanged")
        return { ok: false, priceChanged: true, totalKop: result.totalKop };
      if (result.reason === "slotFull") return { ok: false, errors: { slot: "slotFull" } };
      return { ok: false, errors: {}, formError: result.reason };
    }

    const { order, quote, items } = result;
    if (!order.duplicate && quote) {
      // Без персональних даних у журналі сервера: номер, сума, кількість позицій.
      log.info("order.created", {
        number: order.number,
        totalKop: order.totalKop,
        items: quote.itemCount,
        date: data.date,
        slot: data.slot,
        phone: data.phone,
      });
      // Сповіщення менеджеру — після відповіді клієнту
      after(() =>
        notifyNewOrder({
          number: order.number,
          name: data.name,
          phone: data.phone,
          address: [
            data.customerType === "office" && data.company ? data.company : "",
            `${data.street}, ${data.house}`,
            data.apartment ? `кв./оф. ${data.apartment}` : "",
            data.entrance ? `під'їзд ${data.entrance}` : "",
            data.floor ? `поверх ${data.floor}` : "",
          ]
            .filter(Boolean)
            .join(", "),
          date: data.date,
          slot: data.slot,
          items,
          returnBottles: quote.returnBottles,
          totalKop: order.totalKop,
          comment: data.comment,
        }),
      );
    }
    return { ok: true, token: order.publicToken };
  } catch (error) {
    log.error("order.failed", { error });
    return { ok: false, errors: {}, formError: "server" };
  }
}
