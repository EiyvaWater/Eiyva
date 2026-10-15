import type { Metadata } from "next";
import { format } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { getPricingSettings, getProductBySku } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { ContentPage } from "@/components/content/content-page";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    title: t.pages.deliveryPayment.metaTitle,
    description: t.pages.deliveryPayment.metaDescription,
    alternates: alternatesFor(locale, routes.deliveryPayment),
  };
}

export default async function Page() {
  const { locale, t } = await getDictionary();
  const page = t.pages.deliveryPayment;
  const [bottle, pricingSettings] = await Promise.all([getProductBySku("EIVA-19"), getPricingSettings()]);
  // ціни в текстах — з тих самих налаштувань, що й у кошику (зміниться в одному місці)
  const values = {
    fee: formatMoney(pricingSettings.deliveryFeeKop, locale),
    free: formatMoney(pricingSettings.freeDeliveryFromKop, locale),
    deposit: formatMoney(bottle?.depositKop ?? 0, locale),
  };
  return (
    <ContentPage
      title={page.title}
      intro={page.intro}
      icon="truck"
      sections={page.sections}
      fill={(text) => format(text, values)}
      cta={t.pages.cta}
      hrefs={{
        catalog: localizePath(locale, routes.catalog),
        order: localizePath(locale, `${routes.catalog}/eiva-19-l`),
      }}
    />
  );
}
