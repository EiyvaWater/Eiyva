import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/admin/auth";
import { normalizePhone } from "@/lib/checkout/schema";
import { db } from "@/lib/db";
import { Card, PageHeader, kyivTime, phone } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Клієнти" };

export default function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  return (
    <>
      <PageHeader title="Клієнти" />
      <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaff("customers.view");
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const where: Prisma.CustomerWhereInput = {};
  if (q) {
    const digits = normalizePhone(q);
    const partial = q.replace(/\D/g, "");
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      ...(digits ? [{ phone: digits }] : partial.length >= 4 ? [{ phone: { contains: partial } }] : []),
      { addresses: { some: { street: { contains: q, mode: "insensitive" } } } },
    ];
  }
  const customers = await db.customer.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: {
      _count: { select: { orders: true } },
      addresses: { orderBy: { lastUsedAt: "desc" }, take: 1 },
    },
  });

  return (
    <>
      <form action="/admin/customers" className="mb-4 flex gap-3">
        <input
          name="q"
          aria-label="Пошук клієнта"
          defaultValue={q}
          placeholder="Телефон, імʼя або вулиця"
          className="h-11 w-72 rounded-field bg-surface px-3 ring-1 ring-line ring-inset"
        />
        <button className="h-11 rounded-full bg-primary px-5 font-semibold text-on-primary">Знайти</button>
      </form>
      <Card className="p-0 lg:p-0">
        <ul className="divide-y divide-line">
          {customers.map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/customers/${c.id}`}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-surface-2/60 lg:px-6"
              >
                <span className="font-medium">{c.name}</span>
                <span className="tabular text-fg-muted">{phone(c.phone)}</span>
                <span className="text-fg-muted">
                  {c.addresses[0] ? `${c.addresses[0].street}, ${c.addresses[0].house}` : "—"}
                </span>
                <span className="text-sm text-fg-muted">замовлень: {c._count.orders}</span>
                <span className="text-sm text-fg-muted">{kyivTime(c.updatedAt)}</span>
              </Link>
            </li>
          ))}
          {customers.length === 0 ? (
            <li className="px-6 py-10 text-center text-fg-muted">Нічого не знайдено</li>
          ) : null}
        </ul>
      </Card>
    </>
  );
}
