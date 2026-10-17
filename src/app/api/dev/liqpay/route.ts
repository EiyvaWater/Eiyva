import { liqpayConfig } from "@/lib/payments";
import { decodeData, fromLiqpayAmount, verify } from "@/lib/payments/liqpay";

/**
 * ІМІТАЦІЯ сторінки оплати LiqPay — лише для розробки (LIQPAY_MOCK=true, без ключів; на бойовому — 404).
 * Отримує ту саму підписану форму, що й справжній LiqPay, і дає вибрати результат.
 */
export async function POST(request: Request) {
  const config = liqpayConfig();
  if (!config?.mock) return new Response("Not found", { status: 404 });

  const form = await request.formData();
  const data = String(form.get("data") ?? "");
  const signature = String(form.get("signature") ?? "");
  if (!verify(data, signature, config)) return new Response("Invalid signature", { status: 400 });
  const p = decodeData(data);
  if (!p) return new Response("Bad data", { status: 400 });

  const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const amount = ((fromLiqpayAmount(p.amount) ?? 0) / 100).toFixed(2).replace(".", ",");
  const button = (outcome: string, text: string, color: string) => `
    <form method="post" action="/api/dev/liqpay/complete">
      <input type="hidden" name="data" value="${esc(data)}">
      <input type="hidden" name="signature" value="${esc(signature)}">
      <input type="hidden" name="outcome" value="${outcome}">
      <button style="width:100%;height:52px;border:0;border-radius:999px;font:600 16px system-ui;color:#fff;background:${color};cursor:pointer">${text}</button>
    </form>`;

  const html = `<!doctype html><html lang="uk"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Імітація LiqPay</title></head>
<body style="margin:0;min-height:100svh;display:grid;place-items:center;background:#eef2f5;font:16px/1.5 system-ui;color:#0b2233">
<main style="width:min(420px,calc(100% - 32px));background:#fff;border-radius:24px;padding:28px;box-shadow:0 8px 40px rgb(0 0 0/.08)">
  <p style="margin:0;padding:8px 12px;border-radius:12px;background:#fff4d6;font-size:14px">⚠️ Імітація LiqPay для розробки. Гроші не списуються.</p>
  <h1 style="margin:20px 0 4px;font-size:22px">Оплата замовлення</h1>
  <p style="margin:0;color:#5b6b78">${esc(p.description)}</p>
  <p style="margin:16px 0 0;font-size:32px;font-weight:700">${amount} ₴</p>
  <p style="margin:0 0 20px;color:#5b6b78;font-size:14px">order_id: ${esc(p.order_id)}</p>
  <div style="display:grid;gap:10px">
    ${button("success", "Оплата успішна (картка 4242…4242)", "#1f8a4c")}
    ${button("failure", "Відмова банку", "#c0392b")}
    <a href="${esc(p.result_url)}" style="text-align:center;color:#2563a6;margin-top:6px">Закрити й повернутися на сайт (без оплати)</a>
  </div>
</main></body></html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
