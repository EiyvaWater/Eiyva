import { db } from "@/lib/db";

/** Прибирає тестового клієнта: замовлення, зайняті ними місця в інтервалах і лічильник «5 замовлень за 10 хвилин». */
export async function resetCustomer(phone: string) {
  await resetOrderLimit();
  const orders = await db.order.findMany({ where: { customer: { phone } } });
  for (const o of orders)
    await db.slotBooking.updateMany({
      where: { date: o.deliveryDate, slot: o.slot, booked: { gt: 0 } },
      data: { booked: { decrement: 1 } },
    });
  await db.order.deleteMany({ where: { customer: { phone } } });
  await db.customer.deleteMany({ where: { phone } });
}

export async function resetOrderLimit() {
  await db.rateLimit.deleteMany({ where: { key: { startsWith: "order:ip:" } } });
}
