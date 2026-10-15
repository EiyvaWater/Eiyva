import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { ContentPage } from "@/components/content/content-page";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    title: t.pages.deliveryHome.metaTitle,
    description: t.pages.deliveryHome.metaDescription,
    alternates: alternatesFor(locale, routes.deliveryHome),
  };
}

export default async function Page() {
  const { locale, t } = await getDictionary();
  const page = t.pages.deliveryHome;
  return (
    <ContentPage
      title={page.title}
      intro={page.intro}
      icon="home"
      sections={page.sections}
      cta={t.pages.cta}
      hrefs={{
        catalog: localizePath(locale, routes.catalog),
        order: localizePath(locale, `${routes.catalog}/eiva-19-l`),
      }}
    />
  );
}
