import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { format } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { getPricingSettings, getProductBySku, getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { RevealOnScroll } from "@/components/home/dive";
import { MotionLayer } from "@/components/motion/motion-layer";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { FaqSection, WhySection } from "@/components/landing/landing";
import { OceanDive } from "@/components/ocean/ocean";
import { OceanComposition, OceanFacts, OceanHero } from "@/components/ocean/ocean-sections";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.home, {
    title: { absolute: t.meta.homeTitle },
    description: t.meta.homeDescription,
  });
}

/**
 * Головна (гілка design/iceberg-10): «океан» — 3D-айсберг у воді на першому екрані; над водою — оферта й замовлення
 * (бриф: docs/brief-iceberg-10.md). При прокрутці камера
 * занурюється: цифри про воду, склад і виробник, як замовити — поверх глибини; далі підйом до світла
 * і блок замовлення з живим 3D-бутлем (він вантажиться заздалегідь, поки людина гортає).
 * Попередня головна: _to_delete/page.before-iceberg.tsx.txt.
 */
export default async function HomePage() {
  const { locale, t } = await getDictionary();
  const [featured, sameDay, pricing] = await Promise.all([
    getProductBySku("EIYVA-19"),
    getSameDayRule(),
    getPricingSettings(),
  ]);
  const delivery = deliveryTexts(t.delivery, sameDay);
  const L = t.landing;
  const to = (path: string) => localizePath(locale, path);

  return (
    <>
      <OceanDive>
        <OceanHero
          t={L}
          offer={
            featured
              ? {
                  sku: featured.sku,
                  name: featured.name[locale],
                  priceKop: featured.priceKop,
                  depositKop: featured.depositKop,
                  price: formatMoney(featured.priceKop, locale),
                  freeFromBottles: pricing.freeDeliveryFromBottles,
                  checkoutHref: to(routes.checkout),
                  zonesHref: to(routes.zones),
                  rule: sameDay,
                  deadlineFallback: delivery.short,
                  locale,
                  decrease: t.catalog.decrease,
                  increase: t.catalog.increase,
                }
              : null
          }
        />
        <OceanFacts t={L} documentsHref={`${to(routes.about)}#documents`} />
        <OceanComposition
          q={t.quality}
          producer={{
            title: t.aboutPage.producerTitle,
            text: t.aboutPage.producerText,
            rows: t.aboutPage.producerRows,
          }}
          moreLabel={L.compositionMore}
        />
      </OceanDive>
      <div aria-hidden="true" className="oc-rise" />

      {featured ? (
        <ProductSpotlight
          t={{ ...t.product, deliveryLines: t.product.deliveryLines.map((line) => format(line, delivery)) }}
          locale={locale}
          product={featured}
          checkoutHref={to(routes.checkout)}
          viewCartLabel={t.cart.viewCart}
          inCartLabel={t.catalog.inCart}
          exchangeLabels={t.catalog}
          kicker={L.orderKicker}
          bottle3d
        />
      ) : null}

      <WhySection t={L} />
      <FaqSection t={L} soonest={delivery.soonest} />
      <RevealOnScroll />
      <MotionLayer />
    </>
  );
}
