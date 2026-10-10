import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { BenefitsSection } from "@/components/home/benefits-section";
import { Hero } from "@/components/home/hero";
import { IcebergArt } from "@/components/home/iceberg-art";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { QualitySection } from "@/components/home/quality-section";
import { StorySection } from "@/components/home/story-section";
import { WaterFx } from "@/components/home/water-fx";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    title: { absolute: t.meta.homeTitle },
    description: t.meta.homeDescription,
    alternates: alternatesFor(locale, routes.home),
  };
}

/**
 * Головна — історія занурення: поверхня → історія води → якість → переваги → замовлення.
 * Увесь текст — у звичайному HTML (SEO, доступність, робота без JavaScript).
 * Анімація з'явиться на Етапі 4 поверх цієї ж розмітки.
 */
export default async function HomePage() {
  const { locale, t } = await getDictionary();

  return (
    <>
      {/* Поверхня + перше занурення — одна «сцена»: спільний фон і айсберг, що йде в глибину */}
      <div className="scene relative isolate overflow-hidden">
        <div aria-hidden="true" className="scene-rays pointer-events-none absolute inset-x-0 -z-10" />
        <WaterFx />
        <IcebergArt />
        <div aria-hidden="true" className="scene-waterline pointer-events-none absolute inset-x-0 -z-10" />
        <Hero t={t.hero} />
        <StorySection t={t.story} />
      </div>
      <QualitySection t={t.quality} documentsHref={`${localizePath(locale, routes.about)}#documents`} />
      <BenefitsSection t={t.benefits} />
      <ProductSpotlight t={t.product} locale={locale} />
    </>
  );
}
