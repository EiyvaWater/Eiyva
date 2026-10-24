import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { format } from "@/i18n/config";
import { getProductBySku, getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { BenefitsSection } from "@/components/home/benefits-section";
import { DepthGauge, DiveParallax, RevealOnScroll } from "@/components/home/dive";
import { Hero } from "@/components/home/hero";
import { IcebergArt } from "@/components/home/iceberg-art";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { QualitySection } from "@/components/home/quality-section";
import { StorySection } from "@/components/home/story-section";
import { WaterFx } from "@/components/home/water-fx";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.home, {
    title: { absolute: t.meta.homeTitle },
    description: t.meta.homeDescription,
  });
}

/**
 * Головна — історія занурення: поверхня → історія води → якість → переваги → замовлення.
 * Увесь текст — у звичайному HTML (SEO, доступність, робота без JavaScript).
 * Занурення: «липка» жива вода (WaterFx), айсберг з паралаксом і індикатор глибини (dive.tsx).
 */
export default async function HomePage() {
  const { locale, t } = await getDictionary();
  const [featured, sameDay] = await Promise.all([getProductBySku("EIYVA-19"), getSameDayRule()]);
  const delivery = deliveryTexts(t.delivery, sameDay);

  return (
    <>
      {/* Поверхня + перше занурення — одна «сцена»: спільний фон і айсберг, що йде в глибину */}
      <div className="scene relative isolate overflow-clip" data-water-host="">
        <div aria-hidden="true" className="scene-rays pointer-events-none absolute inset-x-0 -z-10" />
        <WaterFx />
        <IcebergArt />
        <div aria-hidden="true" className="scene-waterline pointer-events-none absolute inset-x-0 -z-10" />
        <Hero t={t.hero} />
        <StorySection t={t.story} />
        <DiveParallax />
      </div>
      {/* Глибина: та сама жива вода продовжується під блоками «Якість» і «Переваги» */}
      <div className="deep relative isolate overflow-clip" data-water-host="">
        <WaterFx />
        <QualitySection t={t.quality} documentsHref={`${localizePath(locale, routes.about)}#documents`} />
        <BenefitsSection t={t.benefits} />
      </div>
      {featured ? (
        <ProductSpotlight
          t={{ ...t.product, deliveryLines: t.product.deliveryLines.map((line) => format(line, delivery)) }}
          locale={locale}
          product={featured}
          checkoutHref={localizePath(locale, routes.checkout)}
          viewCartLabel={t.cart.viewCart}
          inCartLabel={t.catalog.inCart}
          exchangeLabels={t.catalog}
        />
      ) : null}
      <DepthGauge label={t.hero.depthLabel} />
      <RevealOnScroll />
    </>
  );
}
