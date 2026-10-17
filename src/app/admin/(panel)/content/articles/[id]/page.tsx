import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { site } from "@/lib/site";
import { ArticleEditor, type ArticleValues } from "@/components/admin/content/article-editor";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Стаття — Контент" };

const EMPTY: ArticleValues = {
  slug: "",
  titleUk: "",
  titleRu: "",
  excerptUk: "",
  excerptRu: "",
  bodyUk: "",
  bodyRu: "",
  seoTitleUk: "",
  seoTitleRu: "",
  seoDescriptionUk: "",
  seoDescriptionRu: "",
};

export default function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] rounded-block" />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("content.manage");
  const { id: raw } = await params;
  const isNew = raw === "new";
  const id = isNew ? null : Number(raw);
  if (id !== null && (!Number.isInteger(id) || id < 1)) notFound();
  const row = id === null ? null : await db.article.findUnique({ where: { id } });
  if (id !== null && !row) notFound();

  const initial: ArticleValues = row
    ? (Object.fromEntries(
        (Object.keys(EMPTY) as (keyof ArticleValues)[]).map((k) => [k, row[k]]),
      ) as ArticleValues)
    : EMPTY;

  return (
    <div className="grid gap-4">
      <Link href="/admin/content/articles" className="text-[0.9375rem] font-medium text-link hover:underline">
        ← Усі статті
      </Link>
      <h2 className="text-h3">{row ? row.titleUk : "Нова стаття"}</h2>
      <ArticleEditor
        key={row?.id ?? "new"}
        id={row?.id ?? null}
        initial={initial}
        published={row?.status === "PUBLISHED"}
        siteUrl={site.url}
      />
    </div>
  );
}
