import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";
import { createOrder } from "@/lib/orders";
import { applyLiqpayResult } from "@/lib/payments";
import type { LiqpayConfig } from "@/lib/payments/liqpay";
import { currentTotalKop } from "./prices";

/**
 * Онлайн-оплата: застосування відповідей LiqPay напряму з базою (без мережі).
 * Підробка суми, чужий ключ, повтори й одночасні повідомлення, запізнілий «failure» після оплати.
 */

// тестові оплати не мають слати повідомлень у робочий Telegram
process.env.TELEGRAM_BOT_TOKEN = "";

const PHONE = "990000003";
const DATE = "2099-03-10";
const LINES = [{ sku: "EIYVA-19", qty: 2 }];
const config: LiqpayConfig = {
  publicKey: "test_pub",
  privateKey: "test_priv",
  version: 7,
  sandbox: false,
  mock: false,
};

let orderId = "";
let number = "";
let total = 0;
let attempt = 0;

async function cleanup() {
  const customer = await db.customer.findUnique({ where: { phone: PHONE } });
  if (customer) {
    await db.order.deleteMany({ where: { customerId: customer.id } }); // платежі й події — каскадом
    await db.customer.delete({ where: { id: customer.id } });
  }
  await db.slotBooking.deleteMany({ where: { date: new Date(`${DATE}T00:00:00Z`) } });
}

/** Нова спроба оплати (як startPayment, але без ключів LiqPay в оточенні). */
async function newPayment() {
  attempt += 1;
  const p = await db.payment.create({
    data: { orderId, providerOrderId: `${number}-${attempt}`, amountKop: total },
  });
  return p.providerOrderId;
}

const liqpay = (order_id: string, over: Record<string, unknown> = {}) => ({
  order_id,
  status: "success",
  amount: total / 100,
  currency: "UAH",
  public_key: config.publicKey,
  payment_id: 123456,
  paytype: "card",
  sender_card_mask2: "424242*42",
  sender_first_name: "Тест",
  ...over,
});

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await cleanup();
  total = await currentTotalKop(LINES);
  const r = await createOrder(
    {
      name: "Тест Оплата",
      phone: PHONE,
      customerType: "home",
      company: "",
      street: "Тестова",
      house: "3",
      apartment: "",
      entrance: "",
      floor: "",
      date: DATE,
      slot: "08-11",
      payment: "online",
      comment: "",
      consent: true,
      lines: LINES,
      returnBottles: 0,
      expectedTotalKop: total,
      idempotencyKey: crypto.randomUUID(),
      website: "",
    },
    { locale: "uk" },
  );
  if (!r.ok) throw new Error(JSON.stringify(r));
  orderId = r.order.id;
  number = r.order.number;
});

test.afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

test("онлайн-замовлення створюється неоплаченим", async () => {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  expect(order.paymentMethod).toBe("ONLINE");
  expect(order.paymentStatus).toBe("UNPAID");
});

test("підмінена сума чи валюта не зараховується", async () => {
  const id = await newPayment();
  expect(await applyLiqpayResult(liqpay(id, { amount: 1 }), "callback", config)).toEqual({
    ok: false,
    reason: "amountMismatch",
  });
  expect(await applyLiqpayResult(liqpay(id, { currency: "USD" }), "callback", config)).toMatchObject({
    ok: false,
    reason: "amountMismatch",
  });
  expect((await db.payment.findUniqueOrThrow({ where: { providerOrderId: id } })).state).toBe("PENDING");
  expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).paymentStatus).toBe("UNPAID");
});

test("чужий публічний ключ і невідома оплата відхиляються", async () => {
  const id = await newPayment();
  expect(await applyLiqpayResult(liqpay(id, { public_key: "evil" }), "callback", config)).toEqual({
    ok: false,
    reason: "wrongKey",
  });
  expect(await applyLiqpayResult(liqpay("EY-000000-0000-1"), "callback", config)).toEqual({
    ok: false,
    reason: "unknownPayment",
  });
});

test("статус sandbox не вважається оплатою на бойовому", async () => {
  const id = await newPayment();
  const r = await applyLiqpayResult(liqpay(id, { status: "sandbox" }), "callback", config);
  expect(r).toEqual({ ok: true, state: "PENDING", changed: false });
});

test("невдала спроба, потім успішна; одночасні повтори зараховуються один раз", async () => {
  const failed = await newPayment();
  expect(await applyLiqpayResult(liqpay(failed, { status: "failure" }), "callback", config)).toMatchObject({
    ok: true,
    state: "FAILED",
  });

  const id = await newPayment();
  const results = await Promise.all(
    Array.from({ length: 5 }, (_, i) => applyLiqpayResult(liqpay(id), i % 2 ? "status" : "callback", config)),
  );
  expect(results.filter((r) => r.ok && r.changed)).toHaveLength(1);
  const payment = await db.payment.findUniqueOrThrow({
    where: { providerOrderId: id },
    include: { events: true },
  });
  expect(payment.state).toBe("PAID");
  expect(payment.paidAt).not.toBeNull();
  expect(payment.cardMask).toBe("424242*42");
  // по одній події на джерело — повтори не дублюються
  expect(payment.events.map((e) => e.source).sort()).toEqual(["callback", "status"]);
  // імʼя платника не зберігається
  expect(JSON.stringify(payment.events)).not.toContain("Тест");

  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { events: true } });
  expect(order.paymentStatus).toBe("PAID");
  // оплачене онлайн нове замовлення підтверджується автоматично
  expect(order.status).toBe("CONFIRMED");
  expect(order.events.filter((e) => e.actor === "liqpay")).toHaveLength(1);
});

test("запізніле «failure» не скасовує оплату; повернення — так", async () => {
  const paid = await db.payment.findFirstOrThrow({ where: { orderId, state: "PAID" } });
  const late = await applyLiqpayResult(liqpay(paid.providerOrderId, { status: "failure" }), "status", config);
  expect(late).toEqual({ ok: true, state: "PAID", changed: false });

  const refund = await applyLiqpayResult(
    liqpay(paid.providerOrderId, { status: "reversed" }),
    "refund",
    config,
  );
  expect(refund).toEqual({ ok: true, state: "REFUNDED", changed: true });
  expect((await db.order.findUniqueOrThrow({ where: { id: orderId } })).paymentStatus).toBe("REFUNDED");
  // повернене не стає знову оплаченим
  const again = await applyLiqpayResult(liqpay(paid.providerOrderId), "callback", config);
  expect(again).toEqual({ ok: true, state: "REFUNDED", changed: false });
});

test("повідомлення з підробленим підписом відхиляється", async ({ request }) => {
  const data = Buffer.from(JSON.stringify({ order_id: `${number}-1`, status: "success" })).toString("base64");
  const res = await request.post("/api/payments/liqpay/callback", {
    form: { data, signature: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=" },
  });
  // 400 — підпис не збігся; 503 — онлайн-оплата не налаштована (немає ключів у .env.local)
  expect([400, 503]).toContain(res.status());
});
