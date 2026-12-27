import { formatMoney } from "@/lib/format";
import { log } from "@/lib/log";
import type { AppliedPromo, PromoCode } from "@/lib/pricing";
import { slotLabel } from "@/lib/checkout/slots";

/**
 * Сповіщення менеджеру в Telegram про нове замовлення.
 * Працює, лише якщо в .env.local задано TELEGRAM_BOT_TOKEN і TELEGRAM_CHAT_ID; інакше — тихо пропускається.
 * Викликається після відповіді клієнту (after()), тож повільний Telegram не затримує оформлення.
 */

export type OrderNotice = {
  number: string;
  name: string;
  phone: string;
  address: string;
  date: string;
  slot: string;
  items: Array<{ name: string; qty: number }>;
  returnBottles: number;
  totalKop: number;
  promo: AppliedPromo | null;
  comment: string;
  /** cash — при отриманні; online — оплата на сайті (LiqPay) */
  payment: "cash" | "online";
};

/** Назви акцій для співробітників (Telegram, адмінка). */
export const PROMO_STAFF_NAMES: Record<PromoCode, string> = {
  STARTER: "Стартовий набір",
  PACK: "5 + 1",
};

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function notifyNewOrder(order: OrderNotice): Promise<void> {
  const lines = [
    `🧊 <b>Нове замовлення ${escapeHtml(order.number)}</b>`,
    "",
    `👤 ${escapeHtml(order.name)} · <a href="tel:+380${order.phone}">+380 ${order.phone}</a>`,
    `📍 ${escapeHtml(order.address)}`,
    `🗓 ${order.date}, ${slotLabel(order.slot)}`,
    "",
    ...order.items.map((i) => `• ${escapeHtml(i.name)} × ${i.qty}`),
    order.returnBottles > 0 ? `↩️ Порожніх на обмін: ${order.returnBottles}` : "",
    order.promo
      ? `🎁 Акція «${PROMO_STAFF_NAMES[order.promo.code]}»: −${formatMoney(order.promo.discountKop, "uk")}`
      : "",
    order.payment === "online"
      ? `💳 <b>${formatMoney(order.totalKop, "uk")}</b> — оплата онлайн, <b>ще не оплачено</b> (прийде окреме повідомлення)`
      : `💰 <b>${formatMoney(order.totalKop, "uk")}</b> (готівка/картка при отриманні)`,
    order.comment ? `💬 ${escapeHtml(order.comment)}` : "",
  ].filter((l, i, all) => l !== "" || (i > 0 && all[i - 1] !== ""));

  await sendTelegram(lines.join("\n"));
}

/** Оплата онлайн пройшла / повернена — окреме коротке повідомлення до замовлення. */
export async function notifyPayment(p: { number: string; totalKop: number; state: "PAID" | "REFUNDED" }) {
  const amount = formatMoney(p.totalKop, "uk");
  await sendTelegram(
    p.state === "PAID"
      ? `✅ <b>Оплачено онлайн</b> ${escapeHtml(p.number)} — ${amount}. Підтверджено автоматично, дзвонити не потрібно`
      : `↩️ <b>Повернено кошти</b> ${escapeHtml(p.number)} — ${amount}`,
  );
}

async function sendTelegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) log.error("telegram.failed", { status: res.status, body: (await res.text()).slice(0, 300) });
  } catch (error) {
    log.error("telegram.failed", { error });
  }
}
