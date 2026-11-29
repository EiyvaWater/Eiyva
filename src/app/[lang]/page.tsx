import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { format } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { getProductBySku, getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { RevealOnScroll } from "@/components/home/dive";
import { MotionLayer } from "@/components/motion/motion-layer";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { CtaPanel, FaqSection, WhySection } from "@/components/landing/landing";
import { OceanDive } from "@/components/ocean/ocean";
import { OceanComposition, OceanFacts, OceanHero, OceanSteps } from "@/components/ocean/ocean-sections";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.home, {
    title: { absolute: t.meta.homeTitle },
    description: t.meta.homeDescription,
  });
}

/**
 * Головна (гілка design/iceberg-3d): «океан» — 3D-айсберг у воді на першому екрані, при прокрутці камера
 * занурюється: цифри про воду, склад і виробник, як замовити — поверх глибини; далі підйом до світла
 * і блок замовлення з живим 3D-бутлем (він вантажиться заздалегідь, поки людина гортає).
 * Попередня головна: _to_delete/page.before-iceberg.tsx.txt.
 */
export default async function HomePage() {
  const { locale, t } = await getDictionary();
  const [featured, sameDay] = await Promise.all([getProductBySku("EIYVA-19"), getSameDayRule()]);
  const delivery = deliveryTexts(t.delivery, sameDay);
  const L = t.landing;
  const to = (path: string) => localizePath(locale, path);

  return (
    <>
      <OceanDive>
        <OceanHero
          hero={t.hero}
          t={L}
          price={featured ? formatMoney(featured.priceKop, locale) : ""}
          orderHref="#order"
          howHref="#how"
        />
        <OceanFacts t={L} documentsHref={`${to(routes.about)}#documents`} />
        <OceanComposition
          q={t.quality}
          producer={{ title: t.aboutPage.producerTitle, text: t.aboutPage.producerText, rows: t.aboutPage.producerRows }}
        />
        <OceanSteps t={L} orderHref="#order" />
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
      <CtaPanel t={L} href={to(routes.catalog)} orderHref="#order" bottleLabel="" />
      <RevealOnScroll />
      <MotionLayer />
    </>
  );
}
