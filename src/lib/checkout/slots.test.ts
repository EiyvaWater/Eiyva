import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, deliveryDates, isDeliveryDate, kyivDate, slotLabel } from "./slots.ts";

test("kyivDate враховує київський час, а не UTC", () => {
  // 22:30 UTC 14 жовтня = 01:30 15 жовтня в Києві (UTC+3 влітку/восени)
  assert.equal(kyivDate(new Date("2026-10-14T22:30:00Z")), "2026-10-15");
  assert.equal(kyivDate(new Date("2026-10-14T12:00:00Z")), "2026-10-14");
});

test("addDays переходить через межу місяця й року", () => {
  assert.equal(addDays("2026-10-31", 1), "2026-11-01");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("deliveryDates: з завтра, 7 днів", () => {
  const dates = deliveryDates(new Date("2026-10-14T09:00:00Z"));
  assert.equal(dates.length, 7);
  assert.equal(dates[0], "2026-10-15");
  assert.equal(dates[6], "2026-10-21");
});

test("isDeliveryDate відхиляє сьогодні, минуле й далеке майбутнє", () => {
  const now = new Date("2026-10-14T09:00:00Z");
  assert.equal(isDeliveryDate("2026-10-14", now), false);
  assert.equal(isDeliveryDate("2026-10-15", now), true);
  assert.equal(isDeliveryDate("2026-10-30", now), false);
  assert.equal(isDeliveryDate("garbage", now), false);
});

test("slotLabel", () => {
  assert.equal(slotLabel("08-11"), "08:00–11:00");
});
