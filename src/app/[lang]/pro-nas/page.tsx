import { getDocuments } from "@/lib/content";
import { loadSitePage, sitePageMetadata } from "@/lib/content/page-meta";
import { DocumentList } from "@/components/content/document-list";
import { TextPage } from "@/components/content/text-page";

export const generateMetadata = () => sitePageMetadata("about");

/** «Про нас»: текст з адмінки + документи якості (на них веде посилання з головної: #documents). */
export default async function AboutPage() {
  const { locale, t, page, title } = await loadSitePage("about");
  const docs = await getDocuments(locale);
  return (
    <TextPage locale={locale} t={t.content} title={title} body={page?.body ?? null}>
      <DocumentList docs={docs} t={t.content.about} />
    </TextPage>
  );
}
