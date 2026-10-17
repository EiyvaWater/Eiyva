import { db } from "@/lib/db";
import { log } from "@/lib/log";
import { notifyPayment } from "@/lib/notify/telegram";
import {
  LIQPAY_API_URL,
  buildApiRequest,
  buildCheckout,
  canMove,
  fromLiqpayAmount,
  liqpayConfigFromEnv,
  mapStatus,
  safeFields,
  type CheckoutForm,
  type LiqpayConfig,
  type PaymentState,
} from "./liqpay";

/**
 * Онлайн-оплата замовлень через LiqPay: спроби оплати, застосування відповідей, перевірка статусу, повернення.
 *
 * Звідки дізнаємося про оплату (усе сходиться в applyLiqpayResult, повтори безпечні):
 *  1) LiqPay надсилає повідомлення на server_url (/api/payments/liqpay/callback) — основний шлях;
 *  2) клієнт повертається на сторінку замовлення — питаємо статус у LiqPay самі (на випадок, якщо повідомлення
 *     затрималось або сайт недоступний ззовні, як під час розробки);
 *  3) менеджер натискає «Перевірити статус» в адмінці.
 * Гроші зараховуються, лише якщо сума й валюта збігаються з тим, що ми виставили.
 */

export function liqpayConfig(): LiqpayConfig | null {
  return liqpayConfigFromEnv();
}

export function onlinePaymentEnabled(): boolean {
  return liqpayConfig() !== null;
}

/** Скільки спроб оплати на одне замовлення (захист від нескінченного створення посилань) */
const MAX_ATTEMPTS = 10;
/** Посилання на оплату діє 30 хвилин */
const CHECKOUT_TTL_MS = 30 * 60_000;

export type StartPaymentResult =
  | { ok: true; form: CheckoutForm }
  | { ok: false; reason: "disabled" | "notFound" | "notPayable" | "alreadyPaid" | "tooManyAttempts" };

/** Нова спроба оплати → параметри форми для переходу на LiqPay. */
export async function startPayment(
  publicToken: string,
  opts: { siteUrl: string; locale: "uk" | "ru"; now?: Date },
): Promise<StartPaymentResult> {
  const config = liqpayConfig();
  if (!config) return { ok: false, reason: "disabled" };
  const now = opts.now ?? new Date();

  const order = await db.order.findUnique({
    where: { publicToken },
    select: {
      id: true,
      number: true,
      totalKop: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      _count: { select: { payments: true } },
    },
  });
  if (!order) return { ok: false, reason: "notFound" };
  if (order.paymentStatus !== "UNPAID") return { ok: false, reason: "alreadyPaid" };
  if (order.paymentMethod !== "ONLINE" || order.status === "CANCELLED" || order.status === "DELIVERED")
    return { ok: false, reason: "notPayable" };
  if (order._count.payments >= MAX_ATTEMPTS) return { ok: false, reason: "tooManyAttempts" };

  const payment = await db.payment.create({
    data: {
      orderId: order.id,
      providerOrderId: `${order.number}-${order._count.payments + 1}`,
      amountKop: order.totalKop,
    },
    select: { providerOrderId: true, amountKop: true },
  });

  const base = opts.siteUrl.replace(/\/$/, "");
  const prefix = opts.locale === "ru" ? "/ru" : "";
  const form = buildCheckout(config, {
    orderId: payment.providerOrderId,
    amountKop: payment.amountKop,
    description: `Eiyva, замовлення ${order.number}`,
    resultUrl: `${base}${prefix}/zamovlennia/${publicToken}?oplata=1`,
    serverUrl: `${base}/api/payments/liqpay/callback`,
    // російської мови на сторінці оплати LiqPay немає — показуємо українську
    language: "uk",
    expiresAt: new Date(now.getTime() + CHECKOUT_TTL_MS),
    paytypes: process.env.LIQPAY_PAYTYPES?.trim() || undefined,
  });
  return { ok: true, form };
}

export type ApplyResult =
  | { ok: true; state: PaymentState; changed: boolean }
  | { ok: false; reason: "unknownPayment" | "wrongKey" | "amountMismatch" | "badData" };

/**
 * Застосувати відповідь LiqPay (уже перевірену: підпис для callback, TLS-зʼєднання для запитів API).
 * Ідемпотентно: той самий статус удруге нічого не змінює; рядок платежу блокується на час транзакції,
 * тож одночасні callback і перевірка статусу не перезапишуть одне одного.
 */
export async function applyLiqpayResult(
  data: Record<string, unknown>,
  source: "callback" | "status" | "refund",
  config: LiqpayConfig,
): Promise<ApplyResult> {
  const providerOrderId = typeof data.order_id === "string" ? data.order_id : "";
  const providerStatus = typeof data.status === "string" ? data.status.slice(0, 40) : "";
  if (!providerOrderId || !providerStatus) return { ok: false, reason: "badData" };
  if (data.public_key !== undefined && data.public_key !== config.publicKey)
    return { ok: false, reason: "wrongKey" };

  let state = mapStatus(providerStatus, config.sandbox);

  const result = await db.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "payments" WHERE "providerOrderId" = ${providerOrderId} FOR UPDATE`;
    if (locked.length === 0) return { ok: false as const, reason: "unknownPayment" as const };
    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: locked[0].id },
      include: { order: { select: { id: true, number: true, status: true, totalKop: true } } },
    });

    // гроші зараховуємо лише за точним збігом суми й валюти
    let mismatch = false;
    if (state === "PAID") {
      const amountKop = fromLiqpayAmount(data.amount);
      if (amountKop !== payment.amountKop || data.currency !== "UAH") {
        mismatch = true;
        state = "PENDING";
      }
    }

    await tx.paymentEvent.createMany({
      data: [{ paymentId: payment.id, source, providerStatus, data: { ...safeFields(data), mismatch } }],
      skipDuplicates: true,
    });

    const from = payment.state as PaymentState;
    const move = canMove(from, state);
    const now = new Date();
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        lastCheckedAt: now,
        ...(move || from === "PENDING"
          ? {
              providerStatus,
              providerPaymentId: String(data.payment_id ?? payment.providerPaymentId).slice(0, 40),
              paytype: typeof data.paytype === "string" ? data.paytype.slice(0, 30) : payment.paytype,
              cardMask:
                typeof data.sender_card_mask2 === "string"
                  ? data.sender_card_mask2.slice(0, 30)
                  : payment.cardMask,
            }
          : {}),
        ...(move
          ? {
              state,
              ...(state === "PAID" ? { paidAt: now } : {}),
              ...(state === "REFUNDED" ? { refundedAt: now, paidAt: payment.paidAt ?? now } : {}),
            }
          : {}),
      },
    });

    if (move && (state === "PAID" || state === "REFUNDED")) {
      // оплачене онлайн нове замовлення підтверджується автоматично — дзвонити клієнту не потрібно
      const autoConfirm = state === "PAID" && payment.order.status === "NEW";
      await tx.order.update({
        where: { id: payment.order.id },
        data: {
          paymentStatus: state,
          ...(autoConfirm ? { status: "CONFIRMED" as const } : {}),
          events: {
            create: {
              fromStatus: payment.order.status,
              toStatus: autoConfirm ? "CONFIRMED" : payment.order.status,
              actor: "liqpay",
              note:
                state === "PAID"
                  ? `Оплачено онлайн (${providerOrderId})${autoConfirm ? ", підтверджено автоматично" : ""}`
                  : `Кошти повернено (${providerOrderId})`,
            },
          },
        },
      });
    }

    if (mismatch) return { ok: false as const, reason: "amountMismatch" as const, order: payment.order };
    return {
      ok: true as const,
      state: move ? state : from,
      changed: move,
      order: payment.order,
      paidNow: move,
    };
  });

  if (!result.ok) {
    if (result.reason === "amountMismatch")
      log.error("payment.amount_mismatch", { providerOrderId, amount: data.amount, currency: data.currency });
    return { ok: false, reason: result.reason };
  }
  if (result.changed) {
    log.info("payment.state", { providerOrderId, state: result.state, source });
    if (result.state === "PAID" || result.state === "REFUNDED")
      await notifyPayment({
        number: result.order.number,
        totalKop: result.order.totalKop,
        state: result.state,
      });
  }
  return { ok: true, state: result.state, changed: result.changed };
}

/** Запит до API LiqPay (status, refund). Відповідь приходить напряму від liqpay.ua по HTTPS. */
async function liqpayApi(config: LiqpayConfig, params: Record<string, unknown>) {
  const res = await fetch(LIQPAY_API_URL, {
    method: "POST",
    body: buildApiRequest(config, params),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`LiqPay HTTP ${res.status}`);
  const json: unknown = await res.json();
  if (!json || typeof json !== "object") throw new Error("LiqPay: порожня відповідь");
  return json as Record<string, unknown>;
}

/** Уточнити статус у LiqPay і застосувати. */
export async function refreshPayment(
  providerOrderId: string,
): Promise<ApplyResult | { ok: false; reason: "disabled" | "error" }> {
  const config = liqpayConfig();
  if (!config) return { ok: false, reason: "disabled" };
  if (config.mock) {
    // імітація: статус приходить лише повідомленням зі сторінки /api/dev/liqpay
    const p = await db.payment.findUnique({ where: { providerOrderId }, select: { state: true } });
    return p ? { ok: true, state: p.state, changed: false } : { ok: false, reason: "unknownPayment" };
  }
  try {
    const data = await liqpayApi(config, { action: "status", order_id: providerOrderId });
    // ще не оплачували (клієнт закрив сторінку) — LiqPay відповідає помилкою «платіж не знайдено»
    if (data.result === "error" && (data.err_code === "payment_not_found" || !data.payment_id)) {
      await db.payment.updateMany({ where: { providerOrderId }, data: { lastCheckedAt: new Date() } });
      return { ok: true, state: "PENDING", changed: false };
    }
    return await applyLiqpayResult({ ...data, order_id: data.order_id ?? providerOrderId }, "status", config);
  } catch (error) {
    log.error("payment.status_failed", { providerOrderId, error });
    return { ok: false, reason: "error" };
  }
}

/** Перевірити незавершені спроби оплати замовлення (не частіше ніж раз на 10 с на спробу). */
export async function refreshOrderPayments(orderId: string, now = new Date()): Promise<void> {
  const pending = await db.payment.findMany({
    where: {
      orderId,
      state: "PENDING",
      // спроби, старші за добу, вже неактуальні (посилання діє 30 хв)
      createdAt: { gte: new Date(now.getTime() - 24 * 3600_000) },
      OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: new Date(now.getTime() - 10_000) } }],
    },
    select: { providerOrderId: true },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  for (const p of pending) await refreshPayment(p.providerOrderId);
}

/** Повне повернення оплати (адмінка). */
export async function refundPayment(
  providerOrderId: string,
): Promise<{ ok: true } | { ok: false; reason: "disabled" | "notPaid" | "error"; message?: string }> {
  const config = liqpayConfig();
  if (!config) return { ok: false, reason: "disabled" };
  const payment = await db.payment.findUnique({ where: { providerOrderId } });
  if (!payment || payment.state !== "PAID") return { ok: false, reason: "notPaid" };
  if (config.mock) {
    const r = await applyLiqpayResult(
      { order_id: providerOrderId, status: "reversed", amount: payment.amountKop / 100, currency: "UAH" },
      "refund",
      config,
    );
    return r.ok ? { ok: true } : { ok: false, reason: "error" };
  }
  try {
    const data = await liqpayApi(config, {
      action: "refund",
      order_id: providerOrderId,
      amount: payment.amountKop / 100,
    });
    if (data.result !== "ok" && data.status !== "reversed") {
      log.error("payment.refund_failed", { providerOrderId, err: data.err_description ?? data.err_code });
      return { ok: false, reason: "error", message: String(data.err_description ?? data.err_code ?? "") };
    }
    // LiqPay може відповісти без статусу reversed одразу — тоді уточнюємо статус
    if (data.status === "reversed")
      await applyLiqpayResult(
        { ...data, order_id: providerOrderId, amount: payment.amountKop / 100, currency: "UAH" },
        "refund",
        config,
      );
    else await refreshPayment(providerOrderId);
    return { ok: true };
  } catch (error) {
    log.error("payment.refund_failed", { providerOrderId, error });
    return { ok: false, reason: "error" };
  }
}
