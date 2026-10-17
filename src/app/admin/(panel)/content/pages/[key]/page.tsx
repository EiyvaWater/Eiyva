import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/auth";
import { isSitePageKey, SITE_PAGES } from "@/lib/content/pages";
import { db } from "@/lib/db";
import { ru } from "@/i18n/messages/ru";
import { site } from "@/lib/site";
import { SitePageEditor } from "@/components/admin/content/site-page-editor";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Редагування сторінки — Контент" };

export default function EditSitePage({ params }: { params: Promise<{ key: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh] rounded-block" />}>
      <Editor params={params} />
    </Suspense>
  );
}

async function Editor({ params }: { params: Promise<{ key: string }> }) {
  await requireStaff("content.manage");
  const { key } = await params;
  if (!isSitePageKey(key)) notFound();
  const row = await db.sitePage.findUnique({ where: { key } });
  const info = SITE_PAGES[key];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/content/pages" className="text-[0.9375rem] font-medium text-link hover:underline">
          ← Усі сторінки
        </Link>
        <a
          href={info.path}
          target="_blank"
          rel="noopener"
          className="text-[0.9375rem] font-medium text-link hover:underline"
        >
          Відкрити на сайті ↗
        </a>
      </div>
      {row?.placeholder ? (
        <p className="rounded-block bg-warning/15 p-4 text-[0.9375rem]">
          Зараз тут текст-заглушка. Замініть його справжнім текстом (для юридичних сторінок — від юриста) і
          збережіть.
        </p>
      ) : null}
      <SitePageEditor
        pageKey={key}
        path={info.path}
        siteUrl={site.url}
        initial={{
          titleUk: row?.titleUk ?? info.label,
          titleRu: row?.titleRu ?? ru.nav[key],
          bodyUk: row?.bodyUk ?? "",
          bodyRu: row?.bodyRu ?? "",
          seoTitleUk: row?.seoTitleUk ?? "",
          seoTitleRu: row?.seoTitleRu ?? "",
          seoDescriptionUk: row?.seoDescriptionUk ?? "",
          seoDescriptionRu: row?.seoDescriptionRu ?? "",
        }}
      />
    </div>
  );
}
