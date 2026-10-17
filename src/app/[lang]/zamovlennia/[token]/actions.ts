"use server";

import { headers } from "next/headers";
import { isLocale } from "@/i18n/config";
import { log } from "@/lib/log";
import { startPayment } from "@/lib/payments";
import type { CheckoutForm } from "@/lib/payments/liqpay";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { site } from "@/lib/site";

export type PayResult =
  { ok: true; form: CheckoutForm } | { ok: false; reason: "unavailable" | "paid" | "error" };

/** Кнопка «Оплатити» на сторінці замовлення: нова спроба оплати за секретним токеном замовлення. */
export async function payOrder(token: string, localeInput: string): Promise<PayResult> {
  const locale = isLocale(localeInput) ? localeInput : "uk";
  const ip = clientIp(await headers());
  if (!(await rateLimit(`pay:ip:${ip}`, 10, 10 * 60_000))) return { ok: false, reason: "error" };
  try {
    const r = await startPayment(token, { siteUrl: site.url, locale });
    if (r.ok) return { ok: true, form: r.form };
    if (r.reason === "alreadyPaid") return { ok: false, reason: "paid" };
    return {
      ok: false,
      reason: r.reason === "disabled" || r.reason === "notPayable" ? "unavailable" : "error",
    };
  } catch (error) {
    log.error("payment.start_failed", { error });
    return { ok: false, reason: "error" };
  }
}
