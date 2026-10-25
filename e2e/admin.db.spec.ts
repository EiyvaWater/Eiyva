import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";
import type { StaffUser } from "@/lib/admin/auth";
import {
  assignCourier,
  bottleBalance,
  changeOrderStatus,
  deleteOrder,
  markDelivered,
} from "@/lib/admin/orders";
import { PermissionError } from "@/lib/admin/permissions";
import { createOrder } from "@/lib/orders";
import { currentTotalKop } from "./prices";

/**
 * Права й дії адмінки напряму з базою: статуси, тара, курʼєри, журнал.
 * Тестові співробітники й клієнт створюються тут і прибираються після тестів.
 */

const PHONE = "990000002";
const DATE = "2099-02-10";
const day = new Date(`${DATE}T00:00:00Z`);

let manager: StaffUser;
let courier: StaffUser;
let otherCourier: StaffUser;
let orderId: string;

async function staff(email: string, role: "ADMIN" | "MANAGER" | "COURIER"): Promise<StaffUser> {
  const s = await db.staff.upsert({
    where: { email },
    update: { isActive: true, role },
    create: { email, name: `Тест ${role}`, role, passwordHash: "scrypt$test" },
  });
  return { id: s.id, email: s.email, name: s.name, role: s.role, phone: s.phone };
}

async function cleanup() {
  const customer = await db.customer.findUnique({ where: { phone: PHONE } });
  if (customer) {
    await db.order.deleteMany({ where: { customerId: customer.id } });
    await db.customer.delete({ where: { id: customer.id } });
  }
  await db.slotBooking.deleteMany({ where: { date: day } });
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await cleanup();
  manager = await staff("test-manager@eiyva.test", "MANAGER");
  courier = await staff("test-courier@eiyva.test", "COURIER");
  otherCourier = await staff("test-courier2@eiyva.test", "COURIER");
  const result = await createOrder(
    {
      name: "Тест Адмінка",
      phone: PHONE,
      customerType: "home",
      company: "",
      street: "Тестова",
      house: "2",
      apartment: "",
      entrance: "",
      floor: "",
      date: DATE,
      slot: "11-14",
      payment: "cash",
      comment: "",
      consent: true,
      lines: [{ sku: "EIYVA-19", qty: 3 }],
      returnBottles: 1,
      expectedTotalKop: await currentTotalKop([{ sku: "EIYVA-19", qty: 3 }], 1),
      idempotencyKey: crypto.randomUUID(),
      website: "",
    },
    { locale: "uk" },
  );
  if (!result.ok) throw new Error(`не вдалося створити замовлення: ${JSON.stringify(result)}`);
  orderId = result.order.id;
});

test.afterAll(async () => {
  await cleanup();
  // співробітників не видаляємо: на них посилається журнал дій (його не можна чистити) — просто вимикаємо
  await db.staff.updateMany({ where: { email: { endsWith: "@eiyva.test" } }, data: { isActive: false } });
  await db.$disconnect();
});

test("курʼєр не може змінити чуже замовлення", async () => {
  await expect(changeOrderStatus(courier, orderId, "CONFIRMED")).rejects.toBeInstanceOf(PermissionError);
});

test("менеджер підтверджує й призначає курʼєра; недопустимий перехід відхиляється", async () => {
  expect(await changeOrderStatus(manager, orderId, "DELIVERING")).toMatchObject({ ok: false });
  expect(await changeOrderStatus(manager, orderId, "CONFIRMED")).toEqual({ ok: true });
  expect(await assignCourier(manager, orderId, courier.id)).toEqual({ ok: true });
  await expect(assignCourier(courier, orderId, courier.id)).rejects.toBeInstanceOf(PermissionError);
});

test("інший курʼєр не бачить доставку колеги", async () => {
  await expect(changeOrderStatus(otherCourier, orderId, "DELIVERING")).rejects.toBeInstanceOf(
    PermissionError,
  );
});

test("курʼєр: виїхав → доставлено, тара записується в баланс клієнта", async () => {
  expect(await changeOrderStatus(courier, orderId, "DELIVERING")).toEqual({ ok: true });
  expect(await changeOrderStatus(courier, orderId, "CANCELLED")).toMatchObject({ ok: false });
  expect(await markDelivered(courier, orderId, 3, 1)).toEqual({ ok: true });

  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { events: true } });
  expect(order.status).toBe("DELIVERED");
  expect(order.deliveredAt).not.toBeNull();
  expect(order.events.map((e) => e.toStatus)).toEqual(["NEW", "CONFIRMED", "DELIVERING", "DELIVERED"]);
  expect(await bottleBalance(order.customerId)).toBe(2);
  // повторно «доставити» не можна
  expect(await markDelivered(courier, orderId, 3, 1)).toMatchObject({ ok: false });
});

test("журнал дій не можна змінити чи видалити", async () => {
  const entry = await db.auditLog.findFirstOrThrow({ where: { entityId: orderId } });
  await expect(db.auditLog.update({ where: { id: entry.id }, data: { action: "hacked" } })).rejects.toThrow();
  await expect(db.auditLog.delete({ where: { id: entry.id } })).rejects.toThrow();
});

test("скасування звільняє місце в інтервалі", async () => {
  const before = await db.slotBooking.findUniqueOrThrow({
    where: { date_slot: { date: day, slot: "11-14" } },
  });
  const second = await createOrder(
    {
      name: "Тест Адмінка",
      phone: PHONE,
      customerType: "home",
      company: "",
      street: "Тестова",
      house: "2",
      apartment: "",
      entrance: "",
      floor: "",
      date: DATE,
      slot: "11-14",
      payment: "cash",
      comment: "",
      consent: true,
      lines: [{ sku: "CLOVER-M4", qty: 5 }],
      returnBottles: 0,
      expectedTotalKop: await currentTotalKop([{ sku: "CLOVER-M4", qty: 5 }]),
      idempotencyKey: crypto.randomUUID(),
      website: "",
    },
    { locale: "uk" },
  );
  if (!second.ok) throw new Error(JSON.stringify(second));
  expect(await changeOrderStatus(manager, second.order.id, "CANCELLED")).toEqual({ ok: true });
  const after = await db.slotBooking.findUniqueOrThrow({
    where: { date_slot: { date: day, slot: "11-14" } },
  });
  expect(after.booked).toBe(before.booked);
});

test("видалити замовлення може лише адміністратор; місце в інтервалі звільняється", async () => {
  const admin = await staff("test-admin@eiyva.test", "ADMIN");
  const extra = await createOrder(
    {
      name: "Тест Видалення",
      phone: PHONE,
      customerType: "home",
      company: "",
      street: "Тестова",
      house: "2",
      apartment: "",
      entrance: "",
      floor: "",
      date: DATE,
      slot: "14-17",
      payment: "cash",
      comment: "",
      consent: true,
      lines: [{ sku: "CLOVER-M4", qty: 1 }],
      returnBottles: 0,
      expectedTotalKop: await currentTotalKop([{ sku: "CLOVER-M4", qty: 1 }]),
      idempotencyKey: crypto.randomUUID(),
      website: "",
    },
    { locale: "uk" },
  );
  if (!extra.ok) throw new Error(JSON.stringify(extra));
  const slotKey = { date_slot: { date: day, slot: "14-17" } };
  const before = await db.slotBooking.findUniqueOrThrow({ where: slotKey });

  await expect(deleteOrder(manager, extra.order.id)).rejects.toBeInstanceOf(PermissionError);
  expect(await deleteOrder(admin, extra.order.id)).toEqual({ ok: true });
  expect(await db.order.findUnique({ where: { id: extra.order.id } })).toBeNull();
  expect((await db.slotBooking.findUniqueOrThrow({ where: slotKey })).booked).toBe(before.booked - 1);
  const log = await db.auditLog.findFirst({ where: { action: "order.delete", entityId: extra.order.id } });
  expect(log?.staffId).toBe(admin.id);
});
