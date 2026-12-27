import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";
import { getPriceMapFresh, getPricingSettingsFresh } from "@/lib/catalog/fresh";
import type { CheckoutData } from "@/lib/checkout/schema";
import { createOrder } from "@/lib/orders";
import { priceCart, type CartLine, type PromoHistory } from "@/lib/pricing";

/** Акції в замовленні: рішення ухвалює сервер за історією клієнта. Дані тестові, після тестів прибираються. */

const PHONES = ["990000011", "990000012"];
const TEST_DATE = "2099-02-15";
const SET: CartLine[] = [
  { sku: "EIYVA-19", qty: 2 },
  { sku: "CLOVER-M4", qty: 1 },
];
const NEW: PromoHistory = { firstOrder: true };
const OLD: PromoHistory = { firstOrder: false };

async function total(lines: CartLine[], history: PromoHistory) {
  const [prices, settings] = await Promise.all([getPriceMapFresh(), getPricingSettingsFresh()]);
  return priceCart(lines, prices, { history }, settings).totalKop;
}

const order = (lines: CartLine[], expectedTotalKop: number, over: Partial<CheckoutData> = {}) =>
  createOrder(
    {
      name: "Тест Акції",
      phone: PHONES[0],
      customerType: "home",
      company: "",
      street: "Акційна тестова",
      house: "1",
      apartment: "7",
      entrance: "",
      floor: "",
      date: TEST_DATE,
      slot: "09-11",
      payment: "cash",
      comment: "",
      consent: true,
      lines,
      returnBottles: 0,
      expectedTotalKop,
      idempotencyKey: crypto.randomUUID(),
      website: "",
      ...over,
    },
    { locale: "uk" },
  );

async function cleanup() {
  const where = { phone: { in: PHONES } };
  await db.order.deleteMany({ where: { customer: where } });
  await db.customer.deleteMany({ where });
  await db.slotBooking.deleteMany({ where: { date: new Date(`${TEST_DATE}T00:00:00Z`) } });
}

test.describe.configure({ mode: "serial" });
test.beforeEach(cleanup);
test.afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

test("стартовий набір: два одночасні замовлення — знижка лише в одному", async () => {
  const price = await total(SET, NEW);
  const results = await Promise.all([order(SET, price), order(SET, price)]);
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  expect(results.find((r) => !r.ok)).toEqual({
    ok: false,
    reason: "priceChanged",
    totalKop: await total(SET, OLD),
    note: "starterUsed",
  });
  const saved = await db.order.findFirstOrThrow({ where: { customer: { phone: PHONES[0] } } });
  expect(saved.promo).toBe("STARTER");
  expect(saved.goodsKop - saved.discountKop + saved.depositKop + saved.deliveryKop).toBe(saved.totalKop);
});

test("стартовий набір: повтор із тим самим ключем повертає те саме замовлення", async () => {
  const price = await total(SET, NEW);
  const idempotencyKey = crypto.randomUUID();
  const results = await Promise.all([1, 2, 3].map(() => order(SET, price, { idempotencyKey })));
  expect(results.every((r) => r.ok)).toBe(true);
  expect(await db.order.count({ where: { customer: { phone: PHONES[0] } } })).toBe(1);
});

test("стартовий набір: інший телефон на ту саму адресу — без знижки; після скасування знижка знову доступна", async () => {
  const price = await total(SET, NEW);
  expect((await order(SET, price)).ok).toBe(true);
  const other = { phone: PHONES[1], street: "АКЦІЙНА ТЕСТОВА" };
  expect(await order(SET, price, other)).toMatchObject({ ok: false, note: "starterUsed" });
  await db.order.updateMany({ where: { customer: { phone: PHONES[0] } }, data: { status: "CANCELLED" } });
  expect((await order(SET, price, other)).ok).toBe(true);
});

test("5 + 1: знижка зберігається в замовленні й діє на кожне замовлення", async () => {
  const six = [{ sku: "EIYVA-19", qty: 6 }];
  const price = await total(six, OLD);
  for (let i = 0; i < 2; i++) expect((await order(six, price)).ok).toBe(true);
  const saved = await db.order.findMany({ where: { customer: { phone: PHONES[0] } } });
  expect(saved.map((o) => o.promo)).toEqual(["PACK", "PACK"]);
  expect(saved.every((o) => o.discountKop * 6 === o.goodsKop)).toBe(true);
});
