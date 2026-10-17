import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { Card, PageHeader, kyivTime, money } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

export const metadata = { title: "Історія цін" };

const PAGE_SIZE = 50;

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function PriceHistoryPage({ searchParams }: { searchParams: Search }) {
  return (
    <>
      <PageHeader title="Історія цін">
        <Link href="/admin/products" className="text-[0.9375rem] font-medium text-link hover:underline">
          ← Товари й ціни
        </Link>
      </PageHeader>
      <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
        <History searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function History({ searchParams }: { searchParams: Search }) {
  await requireStaff("products.update");
  const sp = await searchParams;
  const sku = typeof sp.sku === "string" ? sp.sku : "";
  const page = Math.max(1, Math.trunc(Number(sp.page)) || 1);

  const products = await db.product.findMany({
    select: { id: true, sku: true, nameUk: true },
    orderBy: [{ category: { sort: "asc" } }, { sort: "asc" }],
  });
  const product = products.find((p) => p.sku === sku);
  const where = product ? { productId: product.id } : {};
  const [rows, total] = await Promise.all([
    db.priceChange.findMany({
      where,
      include: { product: { select: { nameUk: true, sku: true } }, staff: { select: { name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.priceChange.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: { sku?: string; page?: number }) => {
    const q = new URLSearchParams();
    if (p.sku) q.set("sku", p.sku);
    if (p.page && p.page > 1) q.set("page", String(p.page));
    const s = q.toString();
    return `/admin/products/history${s ? `?${s}` : ""}`;
  };
  const chip = (active: boolean) =>
    cn(
      "inline-flex h-9 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap",
      active ? "bg-primary text-on-primary" : "bg-surface ring-1 ring-line ring-inset hover:bg-surface-2",
    );

  return (
    <div className="grid gap-4">
      <nav aria-label="Фільтр за товаром" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        <Link href={href({})} className={chip(!product)}>
          Усі товари
        </Link>
        {products.map((p) => (
          <Link key={p.sku} href={href({ sku: p.sku })} className={chip(product?.sku === p.sku)}>
            {p.nameUk}
          </Link>
        ))}
      </nav>

      <Card className="overflow-x-auto p-0 lg:p-0">
        {rows.length ? (
          <table className="w-full min-w-[640px] text-left text-[0.9375rem]">
            <thead className="border-b border-line text-sm text-fg-muted">
              <tr>
                <th className="px-4 py-3 font-medium lg:pl-6">Коли</th>
                <th className="px-4 py-3 font-medium">Товар</th>
                <th className="px-4 py-3 font-medium">Що</th>
                <th className="px-4 py-3 font-medium">Було → стало</th>
                <th className="px-4 py-3 font-medium">Хто</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const up = r.newKop > r.oldKop;
                return (
                  <tr key={r.id}>
                    <td className="px-4 py-3 whitespace-nowrap lg:pl-6">{kyivTime(r.createdAt)}</td>
                    <td className="px-4 py-3">
                      {r.product.nameUk}
                      <span className="block text-sm text-fg-muted">{r.product.sku}</span>
                    </td>
                    <td className="px-4 py-3">{r.field === "PRICE" ? "Ціна" : "Застава"}</td>
                    <td className="px-4 py-3 whitespace-nowrap tabular">
                      <span className="text-fg-muted line-through">{money(r.oldKop)}</span> →{" "}
                      <span className="font-semibold">{money(r.newKop)}</span>{" "}
                      <span className={cn("text-sm", up ? "text-danger" : "text-success")}>
                        {up ? "▲" : "▼"} {money(Math.abs(r.newKop - r.oldKop))}
                      </span>
                    </td>
                    <td className="px-4 py-3">{r.staff?.name ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="p-6 text-fg-muted">
            {product ? "Ціна цього товару ще не змінювалась." : "Ціни ще не змінювались."}
          </p>
        )}
      </Card>

      {pages > 1 ? (
        <div className="flex items-center justify-between text-[0.9375rem]">
          <span className="text-fg-muted">
            Сторінка {page} з {pages} · записів: {total}
          </span>
          <span className="flex gap-4">
            {page > 1 ? (
              <Link href={href({ sku: product?.sku, page: page - 1 })} className="font-medium text-link">
                ← Новіші
              </Link>
            ) : null}
            {page < pages ? (
              <Link href={href({ sku: product?.sku, page: page + 1 })} className="font-medium text-link">
                Старіші →
              </Link>
            ) : null}
          </span>
        </div>
      ) : null}
    </div>
  );
}
