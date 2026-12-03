/**
 * Тести розрахунку суми. Запуск: pnpm test (node --test; TypeScript Node 24 розуміє сам).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeLines, priceCart, type PriceItem, type PricingSettings } from "./pricing.ts";

const settings: PricingSettings = { deliveryFeeKop: 6000, freeDeliveryFromBottles: 2, maxQty: 99 };
const catalog = new Map<string, PriceItem>([
  ["W19", { sku: "W19", priceKop: 15000, depositKop: 25000 }],
  ["W6", { sku: "W6", priceKop: 6500, depositKop: 0 }],
  ["PUMP", { sku: "PUMP", priceKop: 25000, depositKop: 0 }],
]);

test("порожній кошик — усе нулі, без доставки", () => {
  const q = priceCart([], catalog, {}, settings);
  assert.equal(q.totalKop, 0);
  assert.equal(q.deliveryKop, 0);
  assert.equal(q.freeDeliveryLeftBottles, 0);
});

test("один бутель без обміну: вода + застава + доставка", () => {
  const q = priceCart([{ sku: "W19", qty: 1 }], catalog, {}, settings);
  assert.equal(q.goodsKop, 15000);
  assert.equal(q.depositKop, 25000);
  assert.equal(q.deliveryKop, 6000);
  assert.equal(q.totalKop, 46000);
  assert.equal(q.freeDeliveryLeftBottles, 1);
});

test("обмін порожніх бутлів знімає заставу, але не більше, ніж бутлів у замовленні", () => {
  const q = priceCart([{ sku: "W19", qty: 2 }], catalog, { returnBottles: 5 }, settings);
  assert.equal(q.returnBottles, 2);
  assert.equal(q.depositKop, 0);
  assert.equal(q.deliveryKop, 0, "від 2 бутлів доставка безкоштовна");
  assert.equal(q.totalKop, 30000);
});

test("частковий обмін", () => {
  const q = priceCart([{ sku: "W19", qty: 3 }], catalog, { returnBottles: 1 }, settings);
  assert.equal(q.depositKop, 50000);
});

test("застава лише за бутлі, не за помпу чи малу тару", () => {
  const q = priceCart(
    [
      { sku: "W6", qty: 2 },
      { sku: "PUMP", qty: 1 },
    ],
    catalog,
    {},
    settings,
  );
  assert.equal(q.returnable, 0);
  assert.equal(q.depositKop, 0);
  assert.equal(q.goodsKop, 38000);
  assert.equal(q.deliveryKop, 6000, "безкоштовна доставка — лише за кількістю бутлів, не за сумою");
  assert.equal(q.freeDeliveryLeftBottles, 2);
});

test("помпа + 2 бутлі — доставка безкоштовна", () => {
  const q = priceCart(
    [
      { sku: "W19", qty: 2 },
      { sku: "PUMP", qty: 1 },
    ],
    catalog,
    { returnBottles: 2 },
    settings,
  );
  assert.equal(q.deliveryKop, 0);
  assert.equal(q.freeDeliveryLeftBottles, 0);
});

test("налаштування з бази: старий формат (сума) → типовий поріг 2 бутлі", async () => {
  const { parsePricing } = await import("./pricing.ts");
  assert.deepEqual(parsePricing({ deliveryFeeKop: 7000, freeDeliveryFromKop: 30000, maxQty: 99 }), {
    deliveryFeeKop: 7000,
    freeDeliveryFromBottles: 2,
    maxQty: 99,
  });
  assert.equal(parsePricing(null).freeDeliveryFromBottles, 2);
  assert.equal(parsePricing({ freeDeliveryFromBottles: 3 }).freeDeliveryFromBottles, 3);
});

test("невідомі товари відкидаються, від'ємна чи дробова кількість — виправляється", () => {
  const q = priceCart(
    [
      { sku: "NOPE", qty: 1 },
      { sku: "W6", qty: -3 },
      { sku: "W6", qty: 2.9 },
    ],
    catalog,
    { returnBottles: -2 },
    settings,
  );
  assert.deepEqual(q.unknownSkus, ["NOPE"]);
  assert.equal(q.lines.length, 1);
  assert.equal(q.lines[0].qty, 2);
  assert.equal(q.returnBottles, 0);
});

test("однакові рядки об'єднуються, кількість обмежена maxQty", () => {
  assert.deepEqual(
    normalizeLines(
      [
        { sku: "W19", qty: 60 },
        { sku: "W19", qty: 60 },
      ],
      99,
    ),
    [{ sku: "W19", qty: 99 }],
  );
});
