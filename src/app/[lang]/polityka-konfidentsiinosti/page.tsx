import { loadSitePage, sitePageMetadata } from "@/lib/content/page-meta";
import { TextPage } from "@/components/content/text-page";

export const generateMetadata = () => sitePageMetadata("privacy");

/** Юридичний документ: текст редагується в адмінці (Контент → Сторінки), показується дата оновлення. */
export default async function PrivacyPage() {
  const { locale, t, page, title } = await loadSitePage("privacy");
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
