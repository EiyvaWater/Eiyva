import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { PromotionEditor, type PromotionValues } from "@/components/admin/content/promotion-editor";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Акція — Контент" };

export default function PromotionPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-[60vh] rounded-block" />}>
      <Editor params={params} />
    </Suspense>
  );
}

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("content.manage");
  const { id: raw } = await params;
  const id = raw === "new" ? null : Number(raw);
  if (id !== null && (!Number.isInteger(id) || id < 1)) notFound();
  const row = id === null ? null : await db.promotion.findUnique({ where: { id } });
  if (id !== null && !row) notFound();

  const initial: PromotionValues = row
    ? {
        titleUk: row.titleUk,
        titleRu: row.titleRu,
        textUk: row.textUk,
        textRu: row.textRu,
        badgeUk: row.badgeUk,
        badgeRu: row.badgeRu,
        startsOn: day(row.startsOn),
        endsOn: day(row.endsOn),
        isActive: row.isActive,
        sort: String(row.sort),
      }
    : {
        titleUk: "",
        titleRu: "",
        textUk: "",
        textRu: "",
        badgeUk: "",
        badgeRu: "",
        startsOn: "",
        endsOn: "",
        isActive: true,
        sort: "0",
      };

  return (
    <div className="grid gap-4">
      <Link
        href="/admin/content/promotions"
        className="text-[0.9375rem] font-medium text-link hover:underline"
      >
        ← Усі акції
      </Link>
      <h2 className="text-h3">{row ? row.titleUk : "Нова акція"}</h2>
      <PromotionEditor key={row?.id ?? "new"} id={row?.id ?? null} initial={initial} />
    </div>
  );
}
