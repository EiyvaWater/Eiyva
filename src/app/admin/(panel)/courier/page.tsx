import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { addDays, isOverdue, kyivDate } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { CourierOrderCard } from "@/components/admin/courier-order-card";
import { PageHeader, addressLine, deliveryDay, money, phone, slot } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Мої доставки" };

export default function CourierPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
      <CourierList />
    </Suspense>
  );
}

/** Екран курʼєра (телефон): мої доставки на сьогодні й завтра, дзвінок, маршрут, «доставлено» з тарою. */
async function CourierList() {
  const staff = await requireStaff("courier.own");
  const now = new Date();
  const today = kyivDate(now);
  const days = [today, addDays(today, 1)].map((d) => new Date(`${d}T00:00:00Z`));

  const orders = await db.order.findMany({
    where: {
      courierId: staff.id,
      deliveryDate: { in: days },
      status: { in: ["CONFIRMED", "DELIVERING", "FAILED", "DELIVERED"] },
    },
    orderBy: [{ deliveryDate: "asc" }, { slot: "asc" }, { createdAt: "asc" }],
    include: { items: { select: { name: true, qty: true, depositKop: true } } },
  });

  return (
    <>
      <PageHeader title="Мої доставки" />
      {days.map((day) => {
        const list = orders.filter((o) => o.deliveryDate.getTime() === day.getTime());
        const left = list.filter((o) => o.status !== "DELIVERED").length;
        return (
          <section key={day.toISOString()} className="mb-8">
            <h2 className="mb-3 text-lg font-semibold">
              {day.toISOString().slice(0, 10) === today ? "Сьогодні" : "Завтра"}, {deliveryDay(day)}
              <span className="ml-2 text-sm font-normal text-fg-muted">
                залишилось {left} з {list.length}
              </span>
            </h2>
            {list.length === 0 ? <p className="text-fg-muted">Доставок немає.</p> : null}
            <div className="grid gap-3 md:grid-cols-2">
              {list.map((o) => (
                <CourierOrderCard
                  key={o.id}
                  order={{
                    id: o.id,
                    number: o.number,
                    status: o.status,
                    slot: slot(o.slot),
                    address: addressLine(o),
                    mapQuery: `${o.street} ${o.house}, Київ`,
                    name: o.contactName,
                    phone: phone(o.contactPhone),
                    phoneHref: `tel:+380${o.contactPhone}`,
                    items: o.items.map((i) => `${i.name} × ${i.qty}`).join(", "),
                    bottles: o.items.filter((i) => i.depositKop > 0).reduce((n, i) => n + i.qty, 0),
                    returnBottles: o.returnBottles,
                    total: money(o.totalKop),
                    paidOnline: o.paymentStatus === "PAID",
                    overdue: isOverdue(o, now),
                    comment: o.comment,
                  }}
                />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
