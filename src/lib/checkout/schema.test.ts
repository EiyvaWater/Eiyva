import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutSchema, fieldErrors, formatPhoneDigits, normalizePhone } from "./schema.ts";

const valid = {
  name: "Олена",
  phone: "067 123 45 67",
  customerType: "home",
  street: "Хрещатик",
  house: "1",
  date: "2026-10-15",
  slot: "08-11",
  payment: "cash",
  consent: true,
  lines: [{ sku: "EIYVA-19", qty: 2 }],
  returnBottles: 1,
  expectedTotalKop: 30000,
  idempotencyKey: "0f8fad5b-d9cb-469f-a165-70867728950e",
};

test("normalizePhone приймає різні записи", () => {
  for (const v of ["+380671234567", "380 67 123 45 67", "0671234567", "67 123-45-67"]) {
    assert.equal(normalizePhone(v), "671234567", v);
  }
  assert.equal(normalizePhone("12345"), null);
  assert.equal(normalizePhone("0071234567"), null);
});

test("formatPhoneDigits", () => {
  assert.equal(formatPhoneDigits("671234567"), "67 123 45 67");
  assert.equal(formatPhoneDigits("6712"), "67 12");
});

test("валідна форма проходить і нормалізує телефон", () => {
  const r = checkoutSchema.safeParse(valid);
  assert.ok(r.success);
  assert.equal(r.data.phone, "671234567");
  assert.equal(r.data.comment, "");
});

test("помилки повертаються ключами по полях", () => {
  const r = checkoutSchema.safeParse({
    ...valid,
    name: "A",
    phone: "123",
    consent: false,
    lines: [],
    payment: "crypto",
  });
  assert.equal(r.success, false);
  const errors = fieldErrors(r.error);
  assert.equal(errors.name, "nameShort");
  assert.equal(errors.phone, "phone");
  assert.equal(errors.consent, "consent");
  assert.equal(errors.lines, "emptyCart");
  assert.equal(errors.payment, "payment");
});

test("оплата: готівка або онлайн", () => {
  assert.equal(checkoutSchema.parse({ ...valid, payment: "online" }).payment, "online");
  assert.equal(checkoutSchema.safeParse({ ...valid, payment: "card" }).success, false);
});

test("нецілі й завеликі кількості відхиляються", () => {
  assert.equal(checkoutSchema.safeParse({ ...valid, lines: [{ sku: "EIYVA-19", qty: 1.5 }] }).success, false);
  assert.equal(checkoutSchema.safeParse({ ...valid, lines: [{ sku: "EIYVA-19", qty: 500 }] }).success, false);
});
