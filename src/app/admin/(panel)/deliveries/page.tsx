import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { addDays, DELIVERY_SLOTS, isOverdue, kyivDate } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { CourierSelect } from "@/components/admin/courier-select";
import {
  Card,
  PageHeader,
  StatusBadge,
  addressLine,
  deliveryDay,
  money,
  phone,
  slot,
} from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Доставки" };

export default function DeliveriesPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
      <Deliveries searchParams={searchParams} />
    </Suspense>
  );
}

/** План доставок на день: за інтервалами, з завантаженістю й призначенням курʼєрів. */
async function Deliveries({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  await requireStaff("deliveries.view");
  const sp = await searchParams;
  const date = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : kyivDate(new Date());
  const day = new Date(`${date}T00:00:00Z`);
  const now = new Date();

  const [orders, bookings, couriers, capacitySetting] = await Promise.all([
    db.order.findMany({
      where: { deliveryDate: day, status: { not: "CANCELLED" } },
      orderBy: [{ slot: "asc" }, { createdAt: "asc" }],
      include: { items: { select: { name: true, qty: true, depositKop: true } } },
    }),
    db.slotBooking.findMany({ where: { date: day } }),
    db.staff.findMany({
      where: { role: "COURIER", isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.setting.findUnique({ where: { key: "slotCapacity" } }),
  ]);
  const capacity = Number(capacitySetting?.value ?? 20);
  const bottles = orders.reduce(
    (sum, o) => sum + o.items.filter((i) => i.depositKop > 0).reduce((n, i) => n + i.qty, 0),
    0,
  );
  const unassigned = orders.filter((o) => !o.courierId && o.status !== "DELIVERED").length;

  return (
    <>
      <PageHeader title={`Доставки · ${deliveryDay(day)}`}>
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/deliveries?date=${addDays(date, -1)}`}
            className="rounded-full px-3 py-2 text-link hover:bg-surface-2"
          >
            ← День
          </Link>
          <form action="/admin/deliveries">
            <input
              type="date"
              aria-label="Дата доставки"
              name="date"
              defaultValue={date}
              className="h-10 rounded-field bg-surface px-3 ring-1 ring-line ring-inset"
            />
            <button className="ml-2 h-10 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary">
              Показати
            </button>
          </form>
          <Link
            href={`/admin/deliveries?date=${addDays(date, 1)}`}
            className="rounded-full px-3 py-2 text-link hover:bg-surface-2"
          >
            День →
          </Link>
        </div>
      </PageHeader>

      <p className="mb-4 text-fg-muted">
        Замовлень: <b className="text-fg">{orders.length}</b> · бутлів 19 л:{" "}
        <b className="text-fg">{bottles}</b> · без курʼєра:{" "}
        <b className={unassigned ? "text-danger" : "text-fg"}>{unassigned}</b>
      </p>

      <div className="grid gap-4">
        {DELIVERY_SLOTS.map((s) => {
          const list = orders.filter((o) => o.slot === s);
          const booked = bookings.find((b) => b.slot === s);
          return (
            <Card key={s}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{slot(s)}</h2>
                <span className="text-sm text-fg-muted tabular">
                  зайнято {booked?.booked ?? 0} з {booked?.capacity ?? capacity}
                </span>
              </div>
              {list.length === 0 ? (
                <p className="mt-2 text-sm text-fg-muted">Немає доставок</p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {list.map((o) => (
                    <li key={o.id} className="grid gap-2 py-3 md:grid-cols-[1fr_200px] md:items-center">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/orders/${o.id}`}
                            className="font-semibold text-link tabular hover:underline"
                          >
                            {o.number}
                          </Link>
                          <StatusBadge status={o.status} overdue={isOverdue(o, now)} />
                          <span className="tabular">{money(o.totalKop)}</span>
                          {o.paymentStatus === "PAID" ? (
                            <span className="text-sm font-medium text-success">оплачено онлайн</span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[0.9375rem]">{addressLine(o)}</p>
                        <p className="text-sm text-fg-muted">
                          {o.contactName} · {phone(o.contactPhone)} ·{" "}
                          {o.items.map((i) => `${i.name} × ${i.qty}`).join(", ")}
                          {o.returnBottles ? ` · на обмін ${o.returnBottles}` : ""}
                        </p>
                        {o.comment ? <p className="text-sm text-warning">💬 {o.comment}</p> : null}
                      </div>
                      <CourierSelect orderId={o.id} courierId={o.courierId} couriers={couriers} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
