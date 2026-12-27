"use server";

import { after } from "next/server";
import { headers } from "next/headers";
import { isLocale } from "@/i18n/config";
import { checkoutSchema, fieldErrors, type CheckoutErrorKey } from "@/lib/checkout/schema";
import { isDeliveryDate, isDeliverySlot } from "@/lib/checkout/slots";
import { getSameDayRuleFresh } from "@/lib/catalog/fresh";
import { notifyNewOrder } from "@/lib/notify/telegram";
import { createOrder, type PromoNote } from "@/lib/orders";
import { log } from "@/lib/log";
import { onlinePaymentEnabled, startPayment } from "@/lib/payments";
import type { CheckoutForm } from "@/lib/payments/liqpay";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";

export type PlaceOrderResult =
  /** payment — форма переходу на LiqPay (лише для онлайн-оплати) */
  | { ok: true; token: string; payment?: CheckoutForm }
  | { ok: false; errors: Record<string, CheckoutErrorKey>; formError?: CheckoutErrorKey }
  | { ok: false; priceChanged: true; totalKop: number; note?: PromoNote };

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

  // Дата й інтервал — за київським часом і правилом «день у день» з налаштувань
  const now = new Date();
  const sameDay = await getSameDayRuleFresh();
  if (!isDeliveryDate(data.date, now, sameDay)) return { ok: false, errors: { date: "dateUnavailable" } };
  if (!isDeliverySlot(data.date, data.slot, now, sameDay))
    return { ok: false, errors: { slot: "slotUnavailable" } };
  if (data.payment === "online" && !onlinePaymentEnabled())
    return { ok: false, errors: { payment: "onlineUnavailable" } };

  try {
    const result = await createOrder(data, { locale });
    if (!result.ok) {
      if (result.reason === "priceChanged")
        return { ok: false, priceChanged: true, totalKop: result.totalKop, note: result.note };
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
          promo: quote.promo,
          comment: data.comment,
          payment: data.payment,
        }),
      );
    }

    if (data.payment === "online") {
      // одразу готуємо перехід на оплату; якщо не вийшло — на сторінці замовлення буде кнопка «Оплатити»
      const started = await startPayment(order.publicToken, { siteUrl: site.url, locale }).catch((error) => {
        log.error("payment.start_failed", { number: order.number, error });
        return null;
      });
      if (started?.ok) return { ok: true, token: order.publicToken, payment: started.form };
    }
    return { ok: true, token: order.publicToken };
  } catch (error) {
    log.error("order.failed", { error });
    return { ok: false, errors: {}, formError: "server" };
  }
}
