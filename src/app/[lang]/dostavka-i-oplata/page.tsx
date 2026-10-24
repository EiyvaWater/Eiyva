import type { Metadata } from "next";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getPricingSettings, getProductBySku, getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { formatMoney } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { ContentPage } from "@/components/content/content-page";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.deliveryPayment, {
    title: t.pages.deliveryPayment.metaTitle,
    description: t.pages.deliveryPayment.metaDescription,
  });
}

export default async function Page() {
  const { locale, t } = await getDictionary();
  const page = t.pages.deliveryPayment;
  const [bottle, pricingSettings, sameDay] = await Promise.all([
    getProductBySku("EIYVA-19"),
    getPricingSettings(),
    getSameDayRule(),
  ]);
  const delivery = deliveryTexts(t.delivery, sameDay);
  // ціни в текстах — з тих самих налаштувань, що й у кошику (зміниться в одному місці)
  const values = {
    fee: formatMoney(pricingSettings.deliveryFeeKop, locale),
    free: formatMoney(pricingSettings.freeDeliveryFromKop, locale),
    deposit: formatMoney(bottle?.depositKop ?? 0, locale),
    dates: delivery.dates,
  };
  return (
    <ContentPage
      title={page.title}
      intro={page.intro}
      icon="truck"
      sections={page.sections}
      fill={(text) => format(text, values)}
      cta={{ ...t.pages.cta, text: delivery.cta }}
      hrefs={{
        catalog: localizePath(locale, routes.catalog),
        order: localizePath(locale, `${routes.catalog}/eiyva-19-l`),
      }}
    />
  );
}
