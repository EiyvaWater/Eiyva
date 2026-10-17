import { ContentTabs } from "@/components/admin/content/tabs";
import { PageHeader } from "@/components/admin/ui";

/** Розділ «Контент»: тексти сайту, статті, акції, документи, SEO, оголошення. Право — content.manage. */
export default function ContentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Контент" />
      <ContentTabs />
      {children}
    </>
  );
}
