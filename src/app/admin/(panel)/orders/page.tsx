import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/admin/auth";
import { overdueWhere } from "@/lib/admin/orders";
import { normalizePhone } from "@/lib/checkout/schema";
import { isOverdue } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import {
  Card,
  PageHeader,
  STATUS_LABEL,
  StatusBadge,
  deliveryDay,
  kyivTime,
  money,
  phone,
  slot,
} from "@/components/admin/ui";
import { RowLink } from "@/components/admin/row-link";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Замовлення" };

type Search = { status?: string; date?: string; q?: string; page?: string };

export default function OrdersPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <>
      <PageHeader title="Замовлення" />
      <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
        <OrdersList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const PAGE_SIZE = 50;

async function OrdersList({ searchParams }: { searchParams: Promise<Search> }) {
  await requireStaff("orders.view");
  const sp = await searchParams;
  const now = new Date();
  const where: Prisma.OrderWhereInput = {};
  if (sp.status && sp.status in STATUS_LABEL) where.status = sp.status as never;
  if (sp.status === "OVERDUE") where.AND = [overdueWhere(now)];
  if (sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date)) where.deliveryDate = new Date(`${sp.date}T00:00:00Z`);
  const q = (sp.q ?? "").trim().slice(0, 60);
  if (q) {
    const digits = normalizePhone(q);
    where.OR = [
      { number: { contains: q.toUpperCase() } },
      { contactName: { contains: q, mode: "insensitive" } },
      { street: { contains: q, mode: "insensitive" } },
      ...(digits
        ? [{ contactPhone: digits }]
        : q.replace(/\D/g, "").length >= 4
          ? [{ contactPhone: { contains: q.replace(/\D/g, "") } }]
          : []),
    ];
  }
  const page = Math.max(1, Number(sp.page) || 1);
  const [orders, total] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { courier: { select: { name: true } } },
    }),
    db.order.count({ where }),
  ]);
  const link = (patch: Partial<Search>) => {
    const params = new URLSearchParams(
      Object.entries({ ...sp, page: undefined, ...patch }).filter(([, v]) => v) as string[][],
    );
    return `/admin/orders${params.size ? `?${params}` : ""}`;
  };

  return (
    <>
      {/* фільтри — звичайна форма GET: працює без JavaScript, адресу з фільтрами можна надіслати колезі */}
      <form className="mb-4 flex flex-wrap items-end gap-3" action="/admin/orders">
        <label className="grid gap-1 text-sm">
          <span className="text-fg-muted">Пошук</span>
          <input
            name="q"
            defaultValue={q}
            placeholder="Номер, телефон, імʼя, вулиця"
            className="h-11 w-64 rounded-field bg-surface px-3 ring-1 ring-line ring-inset"
          />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-fg-muted">Статус</span>
          <select
            name="status"
            defaultValue={sp.status ?? ""}
            className="h-11 rounded-field bg-surface px-3 ring-1 ring-line ring-inset"
          >
            <option value="">Усі</option>
            <option value="OVERDUE">Прострочені</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-fg-muted">Дата доставки</span>
          <input
            type="date"
            name="date"
            defaultValue={sp.date ?? ""}
            className="h-11 rounded-field bg-surface px-3 ring-1 ring-line ring-inset"
          />
        </label>
        <button className="h-11 rounded-full bg-primary px-5 font-semibold text-on-primary">Показати</button>
        {q || sp.status || sp.date ? (
          <Link href="/admin/orders" className="h-11 content-center px-2 text-sm text-link">
            Скинути
          </Link>
        ) : null}
      </form>

      {/* телефон: картки */}
      <ul className="grid gap-3 md:hidden">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/admin/orders/${o.id}`} className="block rounded-block bg-surface p-4 shadow-soft">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-link tabular">{o.number}</span>
                <StatusBadge status={o.status} overdue={isOverdue(o, now)} />
              </div>
              <p className="mt-2 text-[0.9375rem]">
                {deliveryDay(o.deliveryDate)}, {slot(o.slot)} ·{" "}
                <span className="tabular">{money(o.totalKop)}</span>
                <PayMark method={o.paymentMethod} status={o.paymentStatus} />
              </p>
              <p className="text-sm text-fg-muted">
                {o.contactName} · {o.street}, {o.house}
                {o.courier ? ` · ${o.courier.name}` : ""}
              </p>
            </Link>
          </li>
        ))}
        {orders.length === 0 ? <li className="py-10 text-center text-fg-muted">Нічого не знайдено</li> : null}
      </ul>

      <Card className="overflow-x-auto p-0 max-md:hidden lg:p-0">
        <table className="w-full min-w-[760px] text-left text-[0.9375rem]">
          <thead className="border-b border-line text-sm text-fg-muted">
            <tr>
              <th className="px-4 py-3 font-medium lg:pl-6">Номер</th>
              <th className="px-4 py-3 font-medium">Статус</th>
              <th className="px-4 py-3 font-medium">Клієнт</th>
              <th className="px-4 py-3 font-medium">Доставка</th>
              <th className="px-4 py-3 font-medium">Курʼєр</th>
              <th className="px-4 py-3 text-right font-medium lg:pr-6">Сума</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((o) => (
              <RowLink
                key={o.id}
                href={`/admin/orders/${o.id}`}
                className={`cursor-pointer align-top hover:bg-surface-2/60 ${isOverdue(o, now) ? "bg-danger/5" : ""}`}
              >
                <td className="px-4 py-3 whitespace-nowrap lg:pl-6">
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="font-semibold text-link tabular hover:underline"
                  >
                    {o.number}
                  </Link>
                  <span className="block text-sm text-fg-muted">{kyivTime(o.createdAt)}</span>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} overdue={isOverdue(o, now)} />
                </td>
                <td className="px-4 py-3">
                  {o.contactName}
                  <span className="block text-sm whitespace-nowrap text-fg-muted tabular">
                    {phone(o.contactPhone)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="whitespace-nowrap">
                    {deliveryDay(o.deliveryDate)}, {slot(o.slot)}
                  </span>
                  <span className="block text-sm text-fg-muted">
                    {o.street}, {o.house}
                  </span>
                </td>
                <td className="px-4 py-3 text-fg-muted">{o.courier?.name ?? "—"}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap tabular lg:pr-6">
                  {money(o.totalKop)}
                  <span className="block text-sm">
                    <PayMark method={o.paymentMethod} status={o.paymentStatus} />
                  </span>
                </td>
              </RowLink>
            ))}
            {orders.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-fg-muted">
                  Нічого не знайдено
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </Card>
      <div className="mt-4 flex items-center justify-between text-sm text-fg-muted">
        <span>Усього: {total}</span>
        <span className="flex gap-3">
          {page > 1 ? (
            <Link href={link({ page: String(page - 1) })} className="text-link">
              ← Новіші
            </Link>
          ) : null}
          {page * PAGE_SIZE < total ? (
            <Link href={link({ page: String(page + 1) })} className="text-link">
              Старіші →
            </Link>
          ) : null}
        </span>
      </div>
    </>
  );
}

/** Позначка онлайн-оплати в списку: оплачено / чекає оплати / повернено. Готівка — без позначки. */
function PayMark({ method, status }: { method: string; status: string }) {
  if (method !== "ONLINE") return null;
  const mark = {
    PAID: { text: "оплачено онлайн", tone: "text-success" },
    UNPAID: { text: "чекає оплати", tone: "text-warning" },
    REFUNDED: { text: "повернено", tone: "text-fg-muted" },
  }[status] ?? { text: status, tone: "" };
  return <span className={`ml-1 font-medium ${mark.tone}`}>· {mark.text}</span>;
}
