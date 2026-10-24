import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { ContentPage } from "@/components/content/content-page";
import { getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { Icon } from "@/components/ui/icon";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.zones, {
    title: t.pages.zones.metaTitle,
    description: t.pages.zones.metaDescription,
  });
}

export default async function Page() {
  const { locale, t } = await getDictionary();
  const page = t.pages.zones;
  const delivery = deliveryTexts(t.delivery, await getSameDayRule());
  return (
    <ContentPage
      title={page.title}
      intro={page.intro}
      icon="drop"
      cta={{ ...t.pages.cta, text: delivery.cta }}
      hrefs={{
        catalog: localizePath(locale, routes.catalog),
        order: localizePath(locale, `${routes.catalog}/eiyva-19-l`),
      }}
    >
      <section aria-labelledby="districts-title" className="mt-10">
        <h2 id="districts-title" className="text-h3">
          {page.districtsTitle}
        </h2>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {page.districts.map((district) => (
            <li
              key={district}
              className="flex items-center gap-2 rounded-card bg-surface px-4 py-3 shadow-soft"
            >
              <Icon name="check" className="size-4 shrink-0 text-accent" strokeWidth={2} />
              {district}
            </li>
          ))}
        </ul>
        <div className="mt-8 rounded-block bg-surface p-6 shadow-soft lg:p-8">
          <h3 className="text-lg font-semibold">{page.outsideTitle}</h3>
          <p className="mt-2 text-fg-muted">{page.outsideText}</p>
          <Link
            href={localizePath(locale, routes.deliveryPayment)}
            className="mt-4 inline-block font-medium text-link hover:underline"
          >
            {t.nav.deliveryPayment} →
          </Link>
        </div>
      </section>
    </ContentPage>
  );
}
