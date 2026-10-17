import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { Card, kyivTime } from "@/components/admin/ui";
import { primaryBtn } from "@/components/admin/content/fields";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Статті — Контент" };

export default function ArticlesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 rounded-block" />}>
      <List />
    </Suspense>
  );
}

async function List() {
  await requireStaff("content.manage");
  const rows = await db.article.findMany({
    select: { id: true, slug: true, titleUk: true, status: true, publishedAt: true, updatedAt: true },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
  });

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.9375rem] text-fg-muted">
          Статті блогу ({"/blog"}). Чернетки на сайті не видно.
        </p>
        <Link href="/admin/content/articles/new" className={primaryBtn}>
          Нова стаття
        </Link>
      </div>
      <Card className="p-0 lg:p-0">
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 lg:px-6">
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/content/articles/${a.id}`} className="font-semibold hover:text-link">
                    {a.titleUk}
                  </Link>
                  <p className="truncate text-sm text-fg-muted">
                    /blog/{a.slug} · змінено {kyivTime(a.updatedAt)}
                  </p>
                </div>
                {a.status === "PUBLISHED" ? (
                  <span className="rounded-full bg-success/15 px-3 py-1 text-sm font-medium text-success">
                    Опублікована{a.publishedAt ? ` ${kyivTime(a.publishedAt)}` : ""}
                  </span>
                ) : (
                  <span className="rounded-full bg-fg/10 px-3 py-1 text-sm font-medium text-fg-muted">
                    Чернетка
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-fg-muted">Статей ще немає. Натисніть «Нова стаття».</p>
        )}
      </Card>
    </div>
  );
}
