import Link from "next/link";
import { requireStaff } from "@/lib/admin/auth";
import { overdueWhere } from "@/lib/admin/orders";
import { kyivDate } from "@/lib/checkout/slots";
import { cn } from "@/lib/cn";
import { db } from "@/lib/db";
import { Card, PageHeader, deliveryDay, kyivTime, money, slot } from "@/components/admin/ui";

export const metadata = { title: "Огляд" };

/** Огляд: нові замовлення (на дзвінок) і доставки на сьогодні/завтра. */
export default async function DashboardPage() {
  await requireStaff("dashboard.view");
  const now = new Date();
  const today = new Date(`${kyivDate(now)}T00:00:00Z`);
  const tomorrow = new Date(today.getTime() + 86_400_000);

  const [fresh, freshCount, todayCount, tomorrowCount, failed, overdue] = await Promise.all([
    db.order.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "asc" }, take: 15 }),
    db.order.count({ where: { status: "NEW" } }),
    db.order.count({ where: { deliveryDate: today, status: { notIn: ["CANCELLED"] } } }),
    db.order.count({ where: { deliveryDate: tomorrow, status: { notIn: ["CANCELLED"] } } }),
    db.order.count({ where: { status: "FAILED" } }),
    db.order.count({ where: overdueWhere(now) }),
  ]);

  const stats = [
    { label: "Нові, чекають дзвінка", value: freshCount, href: "/admin/orders?status=NEW" },
    { label: "Доставок сьогодні", value: todayCount, href: `/admin/deliveries?date=${kyivDate(new Date())}` },
    {
      label: "Доставок завтра",
      value: tomorrowCount,
      href: `/admin/deliveries?date=${tomorrow.toISOString().slice(0, 10)}`,
    },
    { label: "Не вдалося доставити", value: failed, href: "/admin/orders?status=FAILED" },
    { label: "Прострочені", value: overdue, href: "/admin/orders?status=OVERDUE", alert: overdue > 0 },
  ];

  return (
    <>
      <PageHeader title="Огляд" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:gap-4 xl:grid-cols-5">
        {stats.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className={cn(
              "rounded-block bg-surface p-5 shadow-soft transition-shadow hover:shadow-lift",
              "alert" in s && s.alert && "bg-danger/10 ring-1 ring-danger/30",
            )}
          >
            <p
              className={cn(
                "text-[2rem] leading-none font-semibold tabular",
                "alert" in s && s.alert && "text-danger",
              )}
            >
              {s.value}
            </p>
            <p className="mt-2 text-sm text-fg-muted">{s.label}</p>
          </Link>
        ))}
      </div>

      <Card className="mt-6">
        <h2 className="text-lg font-semibold">Нові замовлення — зателефонувати й підтвердити</h2>
        {fresh.length === 0 ? (
          <p className="mt-3 text-fg-muted">Усі замовлення оброблено.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {fresh.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="grid grid-cols-2 gap-x-4 gap-y-0.5 py-3 hover:text-link md:grid-cols-[150px_minmax(0,1fr)_220px_90px_150px] md:items-center"
                >
                  <span className="font-semibold tabular">{o.number}</span>
                  <span className="truncate text-right text-fg-muted md:text-left">{o.contactName}</span>
                  <span className="text-fg-muted">
                    {deliveryDay(o.deliveryDate)}, {slot(o.slot)}
                  </span>
                  <span className="text-right tabular">{money(o.totalKop)}</span>
                  <span className="col-span-2 text-sm text-fg-muted md:col-span-1 md:text-right">
                    створено {kyivTime(o.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
