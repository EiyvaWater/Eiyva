import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  deliveryDates,
  isDeliveryDate,
  isDeliverySlot,
  isOverdue,
  passedSlots,
  kyivDate,
  kyivMinutes,
  parseSameDayRule,
  sameDayOpen,
  slotLabel,
  slotsFor,
} from "./slots.ts";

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
  assert.equal(slotLabel("09-11"), "09:00–11:00");
});

// Київ у жовтні 2026 до 25-го — UTC+3: 09:00Z = 12:00 Київ
const rule = { enabled: true, cutoff: "14:00" };

test("kyivMinutes рахує київський час", () => {
  assert.equal(kyivMinutes(new Date("2026-10-14T09:00:00Z")), 12 * 60);
  assert.equal(kyivMinutes(new Date("2026-10-14T21:30:00Z")), 30); // 00:30 наступного дня
});

test("день у день: до 14:00 сьогодні є серед дат", () => {
  const now = new Date("2026-10-14T09:00:00Z"); // 12:00
  const dates = deliveryDates(now, rule);
  assert.equal(dates[0], "2026-10-14");
  assert.equal(dates.length, 8);
  assert.equal(isDeliveryDate("2026-10-14", now, rule), true);
  // у 12:00 інтервал 11–14 закінчується за 2 год — ще можна; 09–11 уже ні
  assert.deepEqual(slotsFor("2026-10-14", now, rule), ["11-14", "14-17", "17-20"]);
  assert.equal(isDeliverySlot("2026-10-14", "09-11", now, rule), false);
  assert.equal(isDeliverySlot("2026-10-14", "14-17", now, rule), true);
  // інші дні — усі інтервали
  assert.equal(slotsFor("2026-10-15", now, rule).length, 4);
});

test("день у день: після 14:00 сьогодні вже немає", () => {
  const now = new Date("2026-10-14T11:00:00Z"); // 14:00 рівно
  assert.equal(sameDayOpen(now, rule), false);
  assert.equal(deliveryDates(now, rule)[0], "2026-10-15");
  assert.equal(isDeliverySlot("2026-10-14", "17-20", now, rule), false);
  assert.equal(sameDayOpen(new Date("2026-10-14T10:59:00Z"), rule), true); // 13:59
});

test("день у день вимкнено або без правила — з завтра", () => {
  const now = new Date("2026-10-14T06:00:00Z"); // 09:00
  assert.equal(deliveryDates(now, { enabled: false, cutoff: "14:00" })[0], "2026-10-15");
  assert.equal(deliveryDates(now)[0], "2026-10-15");
});

test("parseSameDayRule відкидає сміття", () => {
  assert.deepEqual(parseSameDayRule(null), { enabled: true, cutoff: "12:00" });
  assert.deepEqual(parseSameDayRule({ enabled: false, cutoff: "11:30" }), {
    enabled: false,
    cutoff: "11:30",
  });
  assert.deepEqual(parseSameDayRule({ enabled: "yes", cutoff: "25:00" }), { enabled: true, cutoff: "12:00" });
});

test("прострочене: не доставлене, а інтервал уже минув", () => {
  const now = new Date("2026-10-14T11:30:00Z"); // 14:30 за Києвом
  const order = (status: string, date: string, slot: string) => ({
    status,
    slot,
    deliveryDate: new Date(`${date}T00:00:00Z`),
  });
  assert.equal(isOverdue(order("CONFIRMED", "2026-10-13", "17-20"), now), true); // учора
  assert.equal(isOverdue(order("NEW", "2026-10-14", "11-14"), now), true); // сьогодні, інтервал скінчився о 14:00
  assert.equal(isOverdue(order("DELIVERING", "2026-10-14", "14-17"), now), false); // ще триває
  assert.equal(isOverdue(order("CONFIRMED", "2026-10-15", "09-11"), now), false); // завтра
  // виконані, скасовані й «не вдалося доставити» — не прострочені
  for (const status of ["DELIVERED", "CANCELLED", "FAILED"])
    assert.equal(isOverdue(order(status, "2026-10-13", "09-11"), now), false);
  assert.deepEqual(passedSlots(now), ["09-11", "11-14"]);
});
