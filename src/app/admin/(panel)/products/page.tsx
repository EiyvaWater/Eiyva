import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { ProductRow } from "@/components/admin/product-row";
import { Card, PageHeader } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Товари й ціни" };

export default function ProductsPage() {
  return (
    <>
      <PageHeader title="Товари й ціни">
        <Link
          href="/admin/products/history"
          className="text-[0.9375rem] font-medium text-link hover:underline"
        >
          Історія цін
        </Link>
      </PageHeader>
      <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
        <Products />
      </Suspense>
    </>
  );
}

async function Products() {
  await requireStaff("products.update");
  const products = await db.product.findMany({
    include: { category: { select: { nameUk: true, sort: true } } },
    orderBy: [{ category: { sort: "asc" } }, { sort: "asc" }],
  });
  return (
    <Card className="overflow-x-auto p-0 lg:p-0">
      <p className="px-4 pt-4 text-sm text-fg-muted lg:px-6">
        Ціни в гривнях. Зміни зʼявляються на сайті одразу й записуються в історію цін. Вже оформлені
        замовлення не змінюються.
      </p>
      <table className="mt-2 w-full min-w-[760px] text-left text-[0.9375rem]">
        <thead className="border-b border-line text-sm text-fg-muted">
          <tr>
            <th className="px-4 py-3 font-medium lg:pl-6">Товар</th>
            <th className="px-4 py-3 font-medium">Ціна, грн</th>
            <th className="px-4 py-3 font-medium">Застава, грн</th>
            <th className="px-4 py-3 font-medium">На сайті</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {products.map((p) => (
            <ProductRow
              key={p.sku}
              product={{
                sku: p.sku,
                name: p.nameUk,
                category: p.category.nameUk,
                priceUah: String(p.priceKop / 100),
                depositUah: String(p.depositKop / 100),
                isActive: p.isActive,
                placeholder: p.placeholder,
              }}
            />
          ))}
        </tbody>
      </table>
    </Card>
  );
}
