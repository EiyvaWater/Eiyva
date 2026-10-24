import type { StaffUser } from "./auth";
import { canChangeStatus, PermissionError, can } from "./permissions";
import type { Prisma } from "@/generated/prisma/client";
import { kyivDate, OPEN_ORDER_STATUSES, passedSlots } from "@/lib/checkout/slots";
import { db } from "@/lib/db";

/**
 * Дії із замовленнями з адмінки та екрана курʼєра. Кожна функція сама перевіряє право й власника,
 * пише подію в історію замовлення (order_events) і запис у журнал дій (audit_logs) — в одній транзакції.
 */

export type StatusResult = { ok: true } | { ok: false; error: string };

async function loadForStaff(staff: StaffUser, orderId: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return null;
  // курʼєр бачить і змінює лише призначені йому доставки
  if (staff.role === "COURIER" && order.courierId !== staff.id) throw new PermissionError("courier.own");
  if (staff.role !== "COURIER" && !can(staff.role, "orders.update"))
    throw new PermissionError("orders.update");
  return order;
}

export async function changeOrderStatus(
  staff: StaffUser,
  orderId: string,
  to: string,
  note = "",
): Promise<StatusResult> {
  const order = await loadForStaff(staff, orderId);
  if (!order) return { ok: false, error: "Замовлення не знайдено" };
  if (to === "DELIVERED") return { ok: false, error: "Для «Доставлено» вкажіть тару (кнопка «Доставлено»)" };
  if (!canChangeStatus(staff.role, order.status, to))
    return { ok: false, error: "Такий перехід статусу недоступний" };

  const releasesSlot = to === "CANCELLED" && order.status !== "CANCELLED";
  await db.$transaction(async (tx) => {
    // оптимістичне блокування: якщо статус уже змінив хтось інший — нічого не робимо
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: to as never },
    });
    if (updated.count === 0) throw new Error("Статус уже змінився — оновіть сторінку");
    if (releasesSlot) {
      await tx.$executeRaw`UPDATE "slot_bookings" SET "booked" = GREATEST("booked" - 1, 0)
        WHERE "date" = ${order.deliveryDate}::date AND "slot" = ${order.slot}`;
    }
    // відновлене зі скасованих — знову займає місце в інтервалі
    if (order.status === "CANCELLED" && to !== "CANCELLED") {
      await tx.$executeRaw`UPDATE "slot_bookings" SET "booked" = "booked" + 1
        WHERE "date" = ${order.deliveryDate}::date AND "slot" = ${order.slot}`;
    }
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: to as never,
        actor: staff.id,
        note: note.slice(0, 500),
      },
    });
    await tx.auditLog.create({
      data: {
        staffId: staff.id,
        action: "order.status",
        entity: "order",
        entityId: order.id,
        data: { number: order.number, from: order.status, to },
      },
    });
  });
  return { ok: true };
}

/** «Доставлено»: статус + рух тари (видали повні бутлі, забрали порожні) у балансі клієнта. */
export async function markDelivered(
  staff: StaffUser,
  orderId: string,
  bottlesGiven: number,
  bottlesReturned: number,
): Promise<StatusResult> {
  const order = await loadForStaff(staff, orderId);
  if (!order) return { ok: false, error: "Замовлення не знайдено" };
  if (!canChangeStatus(staff.role, order.status, "DELIVERED")) {
    return { ok: false, error: "Позначити доставленим можна лише замовлення, яке везуть" };
  }
  const given = Math.max(0, Math.min(99, Math.trunc(bottlesGiven) || 0));
  const returned = Math.max(0, Math.min(99, Math.trunc(bottlesReturned) || 0));

  await db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: "DELIVERED", deliveredAt: new Date() },
    });
    if (updated.count === 0) throw new Error("Статус уже змінився — оновіть сторінку");
    const moves = [
      given > 0 ? { delta: given, note: `Видано з замовленням ${order.number}` } : null,
      returned > 0 ? { delta: -returned, note: `Повернено порожніх (${order.number})` } : null,
    ].filter(Boolean) as Array<{ delta: number; note: string }>;
    for (const m of moves) {
      await tx.bottleMovement.create({
        data: { customerId: order.customerId, orderId: order.id, staffId: staff.id, ...m },
      });
    }
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: "DELIVERED",
        actor: staff.id,
        note: `Тара: видано ${given}, забрано ${returned}`,
      },
    });
    await tx.auditLog.create({
      data: {
        staffId: staff.id,
        action: "order.delivered",
        entity: "order",
        entityId: order.id,
        data: { number: order.number, given, returned },
      },
    });
  });
  return { ok: true };
}

export async function assignCourier(
  staff: StaffUser,
  orderId: string,
  courierId: string | null,
): Promise<StatusResult> {
  if (!can(staff.role, "deliveries.assign")) throw new PermissionError("deliveries.assign");
  if (courierId) {
    const courier = await db.staff.findFirst({ where: { id: courierId, role: "COURIER", isActive: true } });
    if (!courier) return { ok: false, error: "Курʼєра не знайдено" };
  }
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { id: true, number: true, courierId: true },
  });
  if (!order) return { ok: false, error: "Замовлення не знайдено" };
  await db.$transaction([
    db.order.update({ where: { id: orderId }, data: { courierId } }),
    db.auditLog.create({
      data: {
        staffId: staff.id,
        action: "order.courier",
        entity: "order",
        entityId: orderId,
        data: { number: order.number, from: order.courierId, to: courierId },
      },
    }),
  ]);
  return { ok: true };
}

export async function saveStaffNote(staff: StaffUser, orderId: string, note: string): Promise<StatusResult> {
  if (!can(staff.role, "orders.update")) throw new PermissionError("orders.update");
  await db.order.update({ where: { id: orderId }, data: { staffNote: note.slice(0, 500) } });
  return { ok: true };
}

/** Баланс бутлів клієнта (скільки наших бутлів у нього на руках). */
export async function bottleBalance(customerId: string): Promise<number> {
  const agg = await db.bottleMovement.aggregate({ where: { customerId }, _sum: { delta: true } });
  return agg._sum.delta ?? 0;
}

/**
 * Перенесення доставки на іншу дату/інтервал (після дзвінка клієнту або коли «не вдалося доставити»).
 * Місце в старому інтервалі звільняється, у новому — бронюється з урахуванням ліміту (атомарно).
 * Замовлення «Не доставлено» після перенесення знову стає «Підтверджено».
 */
export async function rescheduleOrder(
  staff: StaffUser,
  orderId: string,
  date: string,
  slot: string,
): Promise<StatusResult> {
  if (!can(staff.role, "orders.update")) throw new PermissionError("orders.update");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}-\d{2}$/.test(slot))
    return { ok: false, error: "Оберіть дату й інтервал" };
  const newDay = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(newDay.getTime())) return { ok: false, error: "Некоректна дата" };

  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, error: "Замовлення не знайдено" };
  if (!["NEW", "CONFIRMED", "FAILED"].includes(order.status)) {
    return { ok: false, error: "Перенести можна нове, підтверджене або недоставлене замовлення" };
  }
  if (order.deliveryDate.getTime() === newDay.getTime() && order.slot === slot) return { ok: true };

  const capacitySetting = await db.setting.findUnique({ where: { key: "slotCapacity" } });
  const capacity = Number(capacitySetting?.value ?? 20) || 20;
  const from = `${order.deliveryDate.toISOString().slice(0, 10)} ${order.slot}`;

  try {
    await db.$transaction(async (tx) => {
      const booked = await tx.$queryRaw<Array<{ booked: number }>>`
        INSERT INTO "slot_bookings" ("date", "slot", "booked", "capacity")
        VALUES (${newDay}::date, ${slot}, 1, ${capacity})
        ON CONFLICT ("date", "slot") DO UPDATE
          SET "booked" = "slot_bookings"."booked" + 1
          WHERE "slot_bookings"."booked" < "slot_bookings"."capacity"
        RETURNING "booked"`;
      if (booked.length === 0) throw new Error("SLOT_FULL");
      await tx.$executeRaw`UPDATE "slot_bookings" SET "booked" = GREATEST("booked" - 1, 0)
        WHERE "date" = ${order.deliveryDate}::date AND "slot" = ${order.slot}`;

      const nextStatus = order.status === "FAILED" ? "CONFIRMED" : order.status;
      const updated = await tx.order.updateMany({
        where: { id: order.id, status: order.status },
        data: { deliveryDate: newDay, slot, status: nextStatus },
      });
      if (updated.count === 0) throw new Error("Статус уже змінився — оновіть сторінку");
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: nextStatus,
          actor: staff.id,
          note: `Перенесено: ${from} → ${date} ${slot}`,
        },
      });
      await tx.auditLog.create({
        data: {
          staffId: staff.id,
          action: "order.reschedule",
          entity: "order",
          entityId: order.id,
          data: { number: order.number, from, to: `${date} ${slot}` },
        },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "SLOT_FULL")
      return { ok: false, error: "У цьому інтервалі вже немає місць" };
    throw error;
  }
  return { ok: true };
}

/**
 * Видалити замовлення назавжди (лише адміністратор): тестові замовлення, дублікати.
 * Разом із позиціями, історією й спробами оплати; місце в інтервалі звільняється.
 * Оплачене онлайн видалити не можна — спершу повернути кошти (щоб не загубити запис про гроші).
 * У журналі дій лишається запис із номером і сумою.
 */
export async function deleteOrder(staff: StaffUser, orderId: string): Promise<StatusResult> {
  if (!can(staff.role, "orders.delete")) throw new PermissionError("orders.delete");
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      number: true,
      status: true,
      totalKop: true,
      paymentMethod: true,
      paymentStatus: true,
      deliveryDate: true,
      slot: true,
    },
  });
  if (!order) return { ok: false, error: "Замовлення не знайдено" };
  if (order.paymentStatus === "PAID")
    return { ok: false, error: "Замовлення оплачене онлайн — спершу поверніть кошти" };

  await db.$transaction(async (tx) => {
    const deleted = await tx.order.deleteMany({ where: { id: order.id, status: order.status } });
    if (deleted.count === 0) throw new Error("Замовлення щойно змінилося — оновіть сторінку");
    // скасоване й доставлене вже не займають місця в інтервалі
    if (order.status !== "CANCELLED" && order.status !== "DELIVERED") {
      await tx.$executeRaw`UPDATE "slot_bookings" SET "booked" = GREATEST("booked" - 1, 0)
        WHERE "date" = ${order.deliveryDate}::date AND "slot" = ${order.slot}`;
    }
    await tx.auditLog.create({
      data: {
        staffId: staff.id,
        action: "order.delete",
        entity: "order",
        entityId: order.id,
        data: {
          number: order.number,
          status: order.status,
          totalKop: order.totalKop,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
        },
      },
    });
  });
  return { ok: true };
}

/** Умова пошуку прострочених замовлень (та сама логіка, що isOverdue в lib/checkout/slots). */
export function overdueWhere(now: Date): Prisma.OrderWhereInput {
  const today = new Date(`${kyivDate(now)}T00:00:00Z`);
  return {
    status: { in: [...OPEN_ORDER_STATUSES] },
    OR: [{ deliveryDate: { lt: today } }, { deliveryDate: today, slot: { in: passedSlots(now) } }],
  };
}
