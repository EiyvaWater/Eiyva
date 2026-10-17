"use server";

import { revalidatePath } from "next/cache";
import { audit, requireStaff } from "@/lib/admin/auth";
import { PermissionError } from "@/lib/admin/permissions";
import { db } from "@/lib/db";

/** Ручне виправлення балансу бутлів (інвентаризація, клієнт повернув тару без замовлення тощо). */
export async function adjustBottles(customerId: string, delta: number, note: string) {
  try {
    const staff = await requireStaff("bottles.update", "action");
    const d = Math.trunc(Number(delta));
    if (!d || Math.abs(d) > 99)
      return { ok: false as const, error: "Вкажіть кількість від −99 до 99 (не 0)" };
    const reason = String(note ?? "")
      .trim()
      .slice(0, 200);
    if (reason.length < 3) return { ok: false as const, error: "Вкажіть причину" };
    await db.bottleMovement.create({ data: { customerId, delta: d, note: reason, staffId: staff.id } });
    await audit(staff, "bottles.adjust", "customer", customerId, { delta: d, note: reason });
    revalidatePath(`/admin/customers/${customerId}`);
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: error instanceof PermissionError ? "Недостатньо прав" : "Помилка" };
  }
}
