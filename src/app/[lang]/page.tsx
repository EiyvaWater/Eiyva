import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { format } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { getPricingSettings, getProductBySku, getProducts, getSameDayRule } from "@/lib/catalog";
import { AlsoOrder } from "@/components/home/also-order";
import { WhyUs } from "@/components/home/why-us";
import { PromoCards } from "@/components/promo/promo-cards";
import { Kicker } from "@/components/landing/faq-section";
import { UseCases } from "@/components/home/use-cases";
import { deliveryTexts } from "@/lib/delivery-text";
import { RevealOnScroll } from "@/components/home/dive";
import { MotionLayer } from "@/components/motion/motion-layer";
import { OrderScroll } from "@/components/home/order-scroll";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { FaqSection } from "@/components/landing/faq-section";
import { OceanDive } from "@/components/ocean/ocean";
import { OceanComposition, OceanFactCards, OceanHero } from "@/components/ocean/ocean-sections";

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
  const [featured, sameDay, pricing, products] = await Promise.all([
    getProductBySku("EIYVA-19"),
    getSameDayRule(),
    getPricingSettings(),
    getProducts(),
  ]);
  // «Також замовляють»: чотири найходовіші позиції води в малій тарі
  const ALSO = ["EIYVA-0.33", "EIYVA-0.33x12", "EIYVA-1", "EIYVA-1x6"];
  const also = ALSO.map((sku) => products.find((p) => p.sku === sku)).filter((p) => p !== undefined);
  const variantNames = Object.fromEntries(products.map((p) => [p.sku, p.name[locale]]));
  const delivery = deliveryTexts(t.delivery, sameDay);
  const L = t.landing;
  const A = t.aboutPage;
  const to = (path: string) => localizePath(locale, path);

  return (
    // одна обгортка: Next при переході на головну прокручує до першого елемента сторінки — з фрагментом
    // (кілька елементів) він прокручував до останнього й відкривав сторінку на блоці замовлення
    <div className="home-root">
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
        <OceanFactCards
          id="delivery"
          title={L.deliveryTitle}
          items={[
            sameDay.enabled
              ? {
                  value: format(A.facts.sameDay.value, { time: sameDay.cutoff }),
                  label: A.facts.sameDay.label,
                }
              : { value: A.facts.nextDay.value, label: A.facts.nextDay.label },
            { value: A.facts.hours.value, label: A.facts.hours.label },
            {
              value: String(pricing.deliveryFeeKop / 100),
              unit: "грн",
              label: format(L.feeLabel, { count: String(pricing.freeDeliveryFromBottles) }),
            },
            {
              value: A.facts.days.value.split(" ")[0],
              unit: A.facts.days.value.split(" ").slice(1).join(" "),
              label: A.facts.days.label,
            },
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
      <WhyUs
        t={L}
        items={[
          {
            icon: "repeat",
            title: L.whyExchangeTitle,
            text: L.whyExchangeText,
          },
          sameDay.enabled
            ? {
                icon: "clock",
                title: format(L.whyTodayTitle, { time: sameDay.cutoff }),
                text: format(L.whyTodayText, { time: sameDay.cutoff }),
              }
            : { icon: "clock", title: A.facts.nextDay.value, text: A.facts.nextDay.label },
          {
            icon: "truck",
            title: format(L.whyFreeTitle, { count: String(pricing.freeDeliveryFromBottles) }),
            text: format(L.whyFreeText, {
              fee: String(pricing.deliveryFeeKop / 100),
              count: String(pricing.freeDeliveryFromBottles),
            }),
          },
        ]}
      />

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

      {pricing.promos.starter || pricing.promos.pack ? (
        <section aria-labelledby="promo-title" className="py-14 lg:py-20">
          <div className="container-page">
            <Kicker>{t.promos.kicker}</Kicker>
            <h2 id="promo-title" className="mt-3 text-h2">
              {t.promos.title}
            </h2>
            <PromoCards className="mt-6" />
          </div>
        </section>
      ) : null}

      <UseCases
        t={L}
        hrefs={{
          deliveryOffice: to(routes.deliveryOffice),
          coffee: to(`${routes.blog}/voda-dlia-kavomashyny`),
        }}
      />
      <AlsoOrder
        t={L}
        catalogT={t.catalog}
        products={also}
        locale={locale}
        productHref={(slug) => to(`${routes.catalog}/${slug}`)}
        catalogHref={to(routes.catalog)}
        variantNames={variantNames}
      />
      <FaqSection t={L} soonest={delivery.soonest} />
      <RevealOnScroll />
      <MotionLayer />
      <OrderScroll />
    </div>
  );
}
