import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { SITE_PAGES, type SitePageKey } from "@/lib/content/pages";
import { db } from "@/lib/db";
import { Card, kyivTime } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Сторінки — Контент" };

export default function SitePagesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 rounded-block" />}>
      <List />
    </Suspense>
  );
}

async function List() {
  await requireStaff("content.manage");
  const rows = await db.sitePage.findMany({
    select: { key: true, titleUk: true, placeholder: true, updatedAt: true },
  });
  const byKey = new Map(rows.map((r) => [r.key, r]));

  return (
    <Card className="p-0 lg:p-0">
      <p className="px-4 pt-4 text-sm text-fg-muted lg:px-6">
        Сторінки з постійною адресою. Посилання на них — у меню й підвалі сайту.
      </p>
      <ul className="mt-2 divide-y divide-line">
        {(Object.keys(SITE_PAGES) as SitePageKey[]).map((key) => {
          const row = byKey.get(key);
          return (
            <li key={key} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 lg:px-6">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/content/pages/${key}`} className="font-semibold hover:text-link">
                  {row?.titleUk ?? SITE_PAGES[key].label}
                </Link>
                <p className="text-sm text-fg-muted">
                  {SITE_PAGES[key].path}
                  {row ? ` · змінено ${kyivTime(row.updatedAt)}` : ""}
                </p>
              </div>
              {!row ? (
                <span className="rounded-full bg-danger/10 px-3 py-1 text-sm font-medium text-danger">
                  Порожня
                </span>
              ) : row.placeholder ? (
                <span className="rounded-full bg-warning/15 px-3 py-1 text-sm font-medium text-warning">
                  Текст-заглушка
                </span>
              ) : (
                <span className="rounded-full bg-success/15 px-3 py-1 text-sm font-medium text-success">
                  Заповнена
                </span>
              )}
              <a
                href={SITE_PAGES[key].path}
                target="_blank"
                rel="noopener"
                className="text-sm font-medium text-link hover:underline"
              >
                На сайті ↗
              </a>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
