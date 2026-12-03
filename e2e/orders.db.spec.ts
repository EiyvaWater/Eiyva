import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";
import { createOrder } from "@/lib/orders";
import type { CheckoutData } from "@/lib/checkout/schema";
import { currentTotalKop } from "./prices";

/**
 * Перевірки логіки замовлень безпосередньо з базою (потрібна запущена БД: docker compose up -d).
 * Використовуємо дату далеко в майбутньому й тестовий номер, а після тестів прибираємо за собою.
 */

const TEST_PHONE = "990000001";
const TEST_DATE = "2099-01-15";
const LINES = [{ sku: "EIYVA-19", qty: 2 }];
/** Сума за поточними цінами в базі (рахується перед тестами) */
let total = 0;

function data(over: Partial<CheckoutData> = {}): CheckoutData {
  return {
    name: "Тест Інтеграція",
    phone: TEST_PHONE,
    customerType: "home",
    company: "",
    street: "Тестова",
    house: "1",
    apartment: "",
    entrance: "",
    floor: "",
    date: TEST_DATE,
    slot: "09-11",
    payment: "cash",
    comment: "",
    consent: true,
    lines: LINES,
    returnBottles: 0,
    expectedTotalKop: total,
    idempotencyKey: crypto.randomUUID(),
    website: "",
    ...over,
  };
}

async function cleanup() {
  const customer = await db.customer.findUnique({ where: { phone: TEST_PHONE } });
  if (customer) {
    await db.order.deleteMany({ where: { customerId: customer.id } });
    await db.customer.delete({ where: { id: customer.id } });
  }
  await db.slotBooking.deleteMany({ where: { date: new Date(`${TEST_DATE}T00:00:00Z`) } });
}

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  await cleanup();
  total = await currentTotalKop(LINES);
});
test.afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

test("сума рахується з цін у базі; стара сума з браузера → priceChanged", async () => {
  const result = await createOrder(data({ expectedTotalKop: 12345 }), { locale: "uk" });
  expect(result).toEqual({ ok: false, reason: "priceChanged", totalKop: total });
});

test("невідомий товар не приймається", async () => {
  const result = await createOrder(data({ lines: [{ sku: "NO-SUCH", qty: 1 }] }), { locale: "uk" });
  expect(result).toMatchObject({ ok: false, reason: "unknownItems" });
});

test("повтор із тим самим ключем не створює друге замовлення (у тому числі одночасно)", async () => {
  const key = crypto.randomUUID();
  const results = await Promise.all(
    [1, 2, 3].map(() => createOrder(data({ idempotencyKey: key }), { locale: "uk" })),
  );
  const numbers = new Set(results.map((r) => (r.ok ? r.order.number : "fail")));
  expect(numbers.size).toBe(1);
  expect(numbers.has("fail")).toBe(false);
  expect(await db.order.count({ where: { idempotencyKey: key } })).toBe(1);

  const order = await db.order.findUnique({
    where: { idempotencyKey: key },
    include: { items: true, events: true },
  });
  expect(order?.totalKop).toBe(total);
  expect(order?.items).toHaveLength(1);
  expect(order?.events[0]?.toStatus).toBe("NEW");
});

test("інтервал не переповнюється навіть при одночасних замовленнях", async () => {
  // ліміт 3 на цей інтервал, уже 1 зайнято попереднім тестом (слот 08-11) — беремо інший слот
  await db.slotBooking.create({
    data: { date: new Date(`${TEST_DATE}T00:00:00Z`), slot: "17-20", booked: 0, capacity: 3 },
  });
  const results = await Promise.all(
    Array.from({ length: 8 }, () =>
      createOrder(data({ slot: "17-20", idempotencyKey: crypto.randomUUID() }), { locale: "uk" }),
    ),
  );
  const ok = results.filter((r) => r.ok).length;
  const full = results.filter((r) => !r.ok && r.reason === "slotFull").length;
  expect(ok).toBe(3);
  expect(full).toBe(5);
  const slot = await db.slotBooking.findUnique({
    where: { date_slot: { date: new Date(`${TEST_DATE}T00:00:00Z`), slot: "17-20" } },
  });
  expect(slot?.booked).toBe(3);
});

test("база сама відкидає некоректні дані (CHECK-обмеження)", async () => {
  await expect(db.product.update({ where: { sku: "EIYVA-19" }, data: { priceKop: -1 } })).rejects.toThrow();
});
