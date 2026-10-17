import { loadSitePage, sitePageMetadata } from "@/lib/content/page-meta";
import { TextPage } from "@/components/content/text-page";

export const generateMetadata = () => sitePageMetadata("terms");

/** Юридичний документ: текст редагується в адмінці (Контент → Сторінки), показується дата оновлення. */
export default async function TermsPage() {
  const { locale, t, page, title } = await loadSitePage("terms");
  return (
    <TextPage
      locale={locale}
      t={t.content}
      title={title}
      body={page?.body ?? null}
      updatedAt={page?.updatedAt}
    />
  );
}
