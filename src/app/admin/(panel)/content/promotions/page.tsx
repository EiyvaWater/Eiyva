import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { kyivDate } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { Card, deliveryDay } from "@/components/admin/ui";
import { primaryBtn } from "@/components/admin/content/fields";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Акції — Контент" };

export default function PromotionsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 rounded-block" />}>
      <List />
    </Suspense>
  );
}

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

async function List() {
  await requireStaff("content.manage");
  const rows = await db.promotion.findMany({
    orderBy: [{ isActive: "desc" }, { sort: "asc" }, { id: "desc" }],
  });
  const today = kyivDate(new Date());

  const state = (p: (typeof rows)[number]) => {
    const start = day(p.startsOn);
    const end = day(p.endsOn);
    if (!p.isActive) return { text: "Вимкнена", tone: "bg-fg/10 text-fg-muted" };
    if (end && end < today) return { text: "Завершилась", tone: "bg-fg/10 text-fg-muted" };
    if (start && start > today) return { text: "Запланована", tone: "bg-link/10 text-link" };
    return { text: "Діє зараз", tone: "bg-success/15 text-success" };
  };
  const period = (p: (typeof rows)[number]) =>
    p.startsOn || p.endsOn
      ? `${p.startsOn ? deliveryDay(p.startsOn, false) : "…"} — ${p.endsOn ? deliveryDay(p.endsOn, false) : "…"}`
      : "без обмежень у часі";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[0.9375rem] text-fg-muted">
          Сторінка «Акції» на сайті показує ті, що діють сьогодні.
        </p>
        <Link href="/admin/content/promotions/new" className={primaryBtn}>
          Нова акція
        </Link>
      </div>
      <Card className="p-0 lg:p-0">
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((p) => {
              const s = state(p);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 lg:px-6">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/admin/content/promotions/${p.id}`}
                      className="font-semibold hover:text-link"
                    >
                      {p.badgeUk ? `${p.badgeUk} · ` : ""}
                      {p.titleUk}
                    </Link>
                    <p className="text-sm text-fg-muted">{period(p)}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-sm font-medium ${s.tone}`}>{s.text}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-6 text-fg-muted">Акцій ще немає.</p>
        )}
      </Card>
    </div>
  );
}
