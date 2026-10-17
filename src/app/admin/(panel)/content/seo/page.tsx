import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { SEO_PAGES } from "@/lib/content/pages";
import { db } from "@/lib/db";
import { ru } from "@/i18n/messages/ru";
import { uk, type Messages } from "@/i18n/messages/uk";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { SeoEditor } from "@/components/admin/content/seo-editor";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "SEO — Контент" };

/** Тексти за замовчуванням — ті самі, що в generateMetadata сторінок (messages). */
function defaultsFor(path: string, t: Messages): { title: string; description: string } {
  const withBrand = (title: string) => `${title} — ${t.brand.name}`;
  switch (path) {
    case routes.home:
      return { title: t.meta.homeTitle, description: t.meta.homeDescription };
    case routes.catalog:
      return { title: withBrand(t.catalog.metaTitle), description: t.catalog.metaDescription };
    case routes.deliveryHome:
      return {
        title: withBrand(t.pages.deliveryHome.metaTitle),
        description: t.pages.deliveryHome.metaDescription,
      };
    case routes.deliveryOffice:
      return {
        title: withBrand(t.pages.deliveryOffice.metaTitle),
        description: t.pages.deliveryOffice.metaDescription,
      };
    case routes.deliveryPayment:
      return {
        title: withBrand(t.pages.deliveryPayment.metaTitle),
        description: t.pages.deliveryPayment.metaDescription,
      };
    case routes.zones:
      return { title: withBrand(t.pages.zones.metaTitle), description: t.pages.zones.metaDescription };
    case routes.promotions:
      return {
        title: withBrand(t.content.promotions.metaTitle),
        description: t.content.promotions.metaDescription,
      };
    case routes.blog:
      return { title: withBrand(t.content.blog.metaTitle), description: t.content.blog.metaDescription };
    default:
      return { title: "", description: "" };
  }
}

export default function SeoPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
      <List />
    </Suspense>
  );
}

async function List() {
  await requireStaff("content.manage");
  const rows = await db.seoMeta.findMany();
  const byPath = new Map(rows.map((r) => [r.path, r]));
  const host = site.url.replace(/^https?:\/\//, "");

  return (
    <div className="grid gap-4">
      <p className="max-w-3xl text-[0.9375rem] text-fg-muted">
        Заголовок і опис, які Google показує в результатах пошуку. Порожні поля — тексти за замовчуванням
        (сірим). Для сторінок «Про нас», «Контакти», документів і статей SEO-поля — у їхніх формах; для
        товарів — назва й короткий опис з картки товару.
      </p>
      {SEO_PAGES.map((p) => {
        const row = byPath.get(p.path);
        const dUk = defaultsFor(p.path, uk);
        const dRu = defaultsFor(p.path, ru);
        return (
          <SeoEditor
            key={p.path}
            path={p.path}
            label={p.label}
            siteHost={host}
            initial={{
              titleUk: row?.titleUk ?? "",
              titleRu: row?.titleRu ?? "",
              descriptionUk: row?.descriptionUk ?? "",
              descriptionRu: row?.descriptionRu ?? "",
            }}
            defaults={{
              titleUk: dUk.title,
              titleRu: dRu.title,
              descriptionUk: dUk.description,
              descriptionRu: dRu.description,
            }}
          />
        );
      })}
    </div>
  );
}
