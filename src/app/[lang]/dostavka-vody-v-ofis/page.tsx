import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { ContentPage } from "@/components/content/content-page";
import { format } from "@/i18n/config";
import { getPromoCards, PromoCards } from "@/components/promo/promo-cards";
import { getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  const [pack] = await getPromoCards(["PACK"]);
  return seoMetadata(locale, routes.deliveryOffice, {
    title: t.pages.deliveryOffice.metaTitle,
    description: pack?.price
      ? format(t.promos.officeMeta, { price: pack.price })
      : t.pages.deliveryOffice.metaDescription,
  });
}

export default async function Page() {
  const { locale, t } = await getDictionary();
  const page = t.pages.deliveryOffice;
  const delivery = deliveryTexts(t.delivery, await getSameDayRule());
  return (
    <ContentPage
      title={page.title}
      intro={page.intro}
      icon="office"
      lead={<PromoCards only={["PACK"]} heading="h2" className="mt-8 max-w-xl" />}
      sections={page.sections}
      cta={{ ...t.pages.cta, text: delivery.cta }}
      hrefs={{
        catalog: localizePath(locale, routes.catalog),
        order: localizePath(locale, `${routes.catalog}/eiyva-19-l`),
      }}
    />
  );
}
