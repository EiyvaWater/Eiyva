"use server";

import { revalidatePath } from "next/cache";
import { audit, requireStaff } from "@/lib/admin/auth";
import {
  assignCourier,
  changeOrderStatus,
  deleteOrder,
  markDelivered,
  rescheduleOrder,
  saveStaffNote,
  type StatusResult,
} from "@/lib/admin/orders";
import { PermissionError } from "@/lib/admin/permissions";
import { db } from "@/lib/db";
import { log } from "@/lib/log";
import { refreshPayment, refundPayment } from "@/lib/payments";

/** Обгортка: право перевіряється до будь-якої дії; помилки — зрозумілим текстом, без падіння сторінки. */
async function run(fn: () => Promise<StatusResult>, paths: string[]): Promise<StatusResult> {
  try {
    const result = await fn();
    if (result.ok) for (const p of paths) revalidatePath(p);
    return result;
  } catch (error) {
    if (error instanceof PermissionError) return { ok: false, error: "Недостатньо прав" };
    log.error("admin.order_action", { error });
    return { ok: false, error: error instanceof Error ? error.message : "Помилка" };
  }
}

export async function setOrderStatus(orderId: string, to: string, note?: string) {
  return run(
    async () => changeOrderStatus(await requireStaff(undefined, "action"), orderId, to, note),
    [`/admin/orders/${orderId}`, "/admin/orders", "/admin/courier", "/admin/deliveries"],
  );
}

export async function setDelivered(orderId: string, given: number, returned: number) {
  return run(
    async () => markDelivered(await requireStaff(undefined, "action"), orderId, given, returned),
    [`/admin/orders/${orderId}`, "/admin/courier", "/admin/deliveries"],
  );
}

export async function setCourier(orderId: string, courierId: string | null) {
  return run(
    async () => assignCourier(await requireStaff("deliveries.assign", "action"), orderId, courierId),
    [`/admin/orders/${orderId}`, "/admin/deliveries"],
  );
}

export async function setStaffNote(orderId: string, note: string) {
  return run(
    async () => saveStaffNote(await requireStaff("orders.update", "action"), orderId, note),
    [`/admin/orders/${orderId}`],
  );
}

export async function setSchedule(orderId: string, date: string, slot: string) {
  return run(
    async () => rescheduleOrder(await requireStaff("orders.update", "action"), orderId, date, slot),
    [`/admin/orders/${orderId}`, "/admin/orders", "/admin/deliveries"],
  );
}

export async function removeOrder(orderId: string) {
  return run(
    async () => deleteOrder(await requireStaff("orders.delete", "action"), orderId),
    ["/admin/orders", "/admin/deliveries", "/admin"],
  );
}

// ───────────── Онлайн-оплата ─────────────

/** Уточнити статус оплат замовлення в LiqPay (усіх незавершених спроб). */
export async function checkOrderPayment(orderId: string) {
  return run(async () => {
    await requireStaff("payments.view", "action");
    const payments = await db.payment.findMany({
      where: { orderId, state: { in: ["PENDING", "FAILED"] } },
      select: { providerOrderId: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    for (const p of payments) {
      const r = await refreshPayment(p.providerOrderId);
      if (!r.ok && r.reason === "error")
        return { ok: false, error: "LiqPay не відповідає, спробуйте пізніше" };
      if (!r.ok && r.reason === "disabled") return { ok: false, error: "Онлайн-оплата не налаштована" };
    }
    return { ok: true };
  }, [`/admin/orders/${orderId}`, "/admin/orders"]);
}

/** Повернути клієнту всю оплату (лише адміністратор; записується в журнал дій). */
export async function refundOrderPayment(orderId: string, providerOrderId: string) {
  return run(async () => {
    const staff = await requireStaff("payments.refund", "action");
    const payment = await db.payment.findUnique({
      where: { providerOrderId },
      select: { orderId: true, amountKop: true },
    });
    if (!payment || payment.orderId !== orderId) return { ok: false, error: "Оплату не знайдено" };
    const r = await refundPayment(providerOrderId);
    if (!r.ok) {
      const error =
        r.reason === "notPaid"
          ? "Ця оплата не в статусі «оплачено»"
          : r.reason === "disabled"
            ? "Онлайн-оплата не налаштована"
            : `LiqPay відхилив повернення${r.message ? `: ${r.message}` : ""}`;
      return { ok: false, error };
    }
    await audit(staff, "payment.refund", "order", orderId, { providerOrderId, amountKop: payment.amountKop });
    return { ok: true };
  }, [`/admin/orders/${orderId}`, "/admin/orders"]);
}
