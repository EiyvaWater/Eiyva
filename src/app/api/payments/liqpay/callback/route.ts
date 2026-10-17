import { log } from "@/lib/log";
import { applyLiqpayResult, liqpayConfig } from "@/lib/payments";
import { decodeData, verify } from "@/lib/payments/liqpay";

/**
 * Повідомлення LiqPay про оплату (server_url): POST data + signature.
 * Довіряємо лише підписаним даним: підпис рахується нашим приватним ключем, підробити його без ключа неможливо.
 * Повтори того самого повідомлення безпечні (applyLiqpayResult ідемпотентний).
 */
export async function POST(request: Request) {
  const config = liqpayConfig();
  if (!config) return new Response("Payments disabled", { status: 503 });

  let data = "";
  let signature = "";
  try {
    const form = await request.formData();
    data = String(form.get("data") ?? "");
    signature = String(form.get("signature") ?? "");
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  if (!verify(data, signature, config)) {
    log.warn("payment.callback_bad_signature", { length: data.length });
    return new Response("Invalid signature", { status: 400 });
  }
  const payload = decodeData(data);
  if (!payload) return new Response("Bad data", { status: 400 });

  try {
    const result = await applyLiqpayResult(payload, "callback", config);
    if (!result.ok)
      log.warn("payment.callback_rejected", { reason: result.reason, orderId: payload.order_id });
    // 200 і для відхилених: повтор від LiqPay нічого не змінить, а помилку видно в журналі
    return new Response("OK");
  } catch (error) {
    log.error("payment.callback_failed", { error, orderId: payload.order_id });
    // 500 — LiqPay повторить повідомлення пізніше
    return new Response("Error", { status: 500 });
  }
}
