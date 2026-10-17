"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/admin/auth";
import {
  assignCourier,
  changeOrderStatus,
  markDelivered,
  rescheduleOrder,
  saveStaffNote,
  type StatusResult,
} from "@/lib/admin/orders";
import { PermissionError } from "@/lib/admin/permissions";
import { log } from "@/lib/log";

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
