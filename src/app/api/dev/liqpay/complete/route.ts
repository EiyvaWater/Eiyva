import { liqpayConfig } from "@/lib/payments";
import { decodeData, encodeData, sign, verify } from "@/lib/payments/liqpay";

/**
 * ІМІТАЦІЯ: результат «оплати» → підписане повідомлення на наш server_url (як від справжнього LiqPay)
 * → повернення клієнта на result_url. Лише для розробки (LIQPAY_MOCK=true).
 */
export async function POST(request: Request) {
  const config = liqpayConfig();
  if (!config?.mock) return new Response("Not found", { status: 404 });

  const form = await request.formData();
  const data = String(form.get("data") ?? "");
  if (!verify(data, String(form.get("signature") ?? ""), config))
    return new Response("Invalid signature", { status: 400 });
  const p = decodeData(data);
  if (!p) return new Response("Bad data", { status: 400 });
  const outcome = form.get("outcome") === "success" ? "success" : "failure";

  const callback = encodeData({
    version: config.version,
    public_key: config.publicKey,
    action: "pay",
    status: outcome,
    order_id: p.order_id,
    amount: p.amount,
    currency: p.currency,
    payment_id: Math.floor(Math.random() * 1e9),
    paytype: "card",
    sender_card_mask2: "424242*42",
    ...(outcome === "failure" ? { err_code: "limit", err_description: "Імітація: відмова банку" } : {}),
  });
  // так само, як справжній LiqPay: POST data + signature на server_url
  const serverUrl = new URL(String(p.server_url));
  await fetch(new URL(serverUrl.pathname, request.url), {
    method: "POST",
    body: new URLSearchParams({
      data: callback,
      signature: sign(callback, config.privateKey, config.version),
    }),
  });
  return Response.redirect(String(p.result_url), 303);
}
