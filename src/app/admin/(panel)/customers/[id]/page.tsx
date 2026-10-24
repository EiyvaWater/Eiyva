import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { bottleBalance } from "@/lib/admin/orders";
import { can } from "@/lib/admin/permissions";
import { isOverdue } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { BottleAdjust } from "@/components/admin/bottle-adjust";
import {
  Card,
  PageHeader,
  StatusBadge,
  addressLine,
  deliveryDay,
  kyivTime,
  money,
  phone,
} from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Клієнт" };

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
      <Customer params={params} />
    </Suspense>
  );
}

async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff("customers.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      addresses: { orderBy: { lastUsedAt: "desc" } },
      orders: { orderBy: { createdAt: "desc" }, take: 50 },
      bottles: { orderBy: { createdAt: "desc" }, take: 30 },
    },
  });
  if (!customer) notFound();
  const balance = await bottleBalance(customer.id);
  const now = new Date();
  const spent = customer.orders.filter((o) => o.status === "DELIVERED").reduce((s, o) => s + o.totalKop, 0);

  return (
    <>
      <PageHeader title={customer.name} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        <div className="grid gap-4">
          <Card>
            <dl className="grid gap-3 text-[0.9375rem] sm:grid-cols-3">
              <div>
                <dt className="text-sm text-fg-muted">Телефон</dt>
                <dd>
                  <a href={`tel:+380${customer.phone}`} className="font-medium text-link tabular">
                    {phone(customer.phone)}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-sm text-fg-muted">Замовлень / доставлено на суму</dt>
                <dd className="tabular">
                  {customer.orders.length} / {money(spent)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-fg-muted">Клієнт з</dt>
                <dd>{kyivTime(customer.createdAt)}</dd>
              </div>
            </dl>
            <h2 className="mt-5 font-semibold">Адреси</h2>
            <ul className="mt-2 grid gap-1 text-[0.9375rem]">
              {customer.addresses.map((a) => (
                <li key={a.id}>
                  {a.type === "OFFICE" ? "Офіс: " : ""}
                  {addressLine(a)}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="font-semibold">Замовлення</h2>
            <ul className="mt-2 divide-y divide-line">
              {customer.orders.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 hover:text-link"
                  >
                    <span className="font-semibold tabular">{o.number}</span>
                    <span className="text-fg-muted">{deliveryDay(o.deliveryDate)}</span>
                    <span className="tabular">{money(o.totalKop)}</span>
                    <StatusBadge status={o.status} overdue={isOverdue(o, now)} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <Card>
          <h2 className="font-semibold">Бутлі 19 л</h2>
          <p className="mt-1 text-[2rem] leading-none font-semibold tabular">{balance}</p>
          <p className="text-sm text-fg-muted">наших бутлів у клієнта на руках</p>
          <ul className="mt-4 grid gap-1.5 text-sm">
            {customer.bottles.map((m) => (
              <li key={m.id} className="flex justify-between gap-3">
                <span className="text-fg-muted">
                  {kyivTime(m.createdAt)} · {m.note}
                </span>
                <span className={`tabular ${m.delta > 0 ? "text-fg" : "text-success"}`}>
                  {m.delta > 0 ? `+${m.delta}` : m.delta}
                </span>
              </li>
            ))}
            {customer.bottles.length === 0 ? <li className="text-fg-muted">Руху тари ще не було</li> : null}
          </ul>
          {can(staff.role, "bottles.update") ? <BottleAdjust customerId={customer.id} /> : null}
        </Card>
      </div>
    </>
  );
}
