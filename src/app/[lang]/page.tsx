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
import { OrderScroll } from "@/components/home/order-scroll";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { FaqSection, WhySection } from "@/components/landing/landing";
import { OceanDive } from "@/components/ocean/ocean";
import { OceanComposition, OceanHero, OceanTiles } from "@/components/ocean/ocean-sections";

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
  const A = t.aboutPage;
  const to = (path: string) => localizePath(locale, path);

  return (
    <>
      <OceanDive>
        <OceanHero
          t={L}
          offer={
            featured
              ? {
                  price: formatMoney(featured.priceKop, locale),
                  rule: sameDay,
                  deadlineFallback: delivery.short,
                }
              : null
          }
        />
        <OceanTiles
          id="delivery"
          kicker={L.deliveryKicker}
          title={L.deliveryTitle}
          tiles={[
            sameDay.enabled
              ? {
                  icon: "truck",
                  value: format(A.facts.sameDay.value, { time: sameDay.cutoff }),
                  label: A.facts.sameDay.label,
                }
              : { icon: "truck", value: A.facts.nextDay.value, label: A.facts.nextDay.label },
            { icon: "clock", value: A.facts.hours.value, label: A.facts.hours.label },
            {
              icon: "tag",
              value: formatMoney(pricing.deliveryFeeKop, locale),
              label: format(L.feeLabel, { count: String(pricing.freeDeliveryFromBottles) }),
            },
            { icon: "repeat", value: A.facts.days.value, label: A.facts.days.label },
          ]}
          link={{ href: to(routes.deliveryPayment), label: L.deliveryLink }}
        />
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
      <OrderScroll />
    </>
  );
}
