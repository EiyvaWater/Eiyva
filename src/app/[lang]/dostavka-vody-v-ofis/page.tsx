import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { ContentPage } from "@/components/content/content-page";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.deliveryOffice, {
    title: t.pages.deliveryOffice.metaTitle,
    description: t.pages.deliveryOffice.metaDescription,
  });
}

export default async function Page() {
  const { locale, t } = await getDictionary();
  const page = t.pages.deliveryOffice;
  return (
    <ContentPage
      title={page.title}
      intro={page.intro}
      icon="office"
      sections={page.sections}
      cta={t.pages.cta}
      hrefs={{
        catalog: localizePath(locale, routes.catalog),
        order: localizePath(locale, `${routes.catalog}/eiyva-19-l`),
      }}
    />
  );
}
