import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { format } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { getProductBySku, getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { RevealOnScroll } from "@/components/home/dive";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { CtaPanel, FaqSection, LandingHero, StepsSection, WhySection } from "@/components/landing/landing";
import { LandingDive } from "@/components/landing/landing-dive";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.home, {
    title: { absolute: t.meta.homeTitle },
    description: t.meta.homeDescription,
  });
}

/**
 * Головна у стилі макета маркетолога (гілка design/marketing-style):
 * перший екран → чому Eiyva → як замовити → замовлення → питання → заклик.
 * Попередня головна («занурення» з айсбергом) лишилася в гілці main.
 */
/**
 * ПРОБА: «занурення» під першим екраном (вода, глибина, підводні блоки зі старої головної).
 * false — повернути головну як була до проби (блок «Чому Eiyva» замість занурення).
 */
const HOME_DIVE = false;

export default async function HomePage() {
  const { locale, t } = await getDictionary();
  const [featured, sameDay] = await Promise.all([getProductBySku("EIYVA-19"), getSameDayRule()]);
  const delivery = deliveryTexts(t.delivery, sameDay);
  const L = t.landing;
  const to = (path: string) => localizePath(locale, path);

  return (
    <>
      <LandingHero
        t={L}
        price={featured ? formatMoney(featured.priceKop, locale) : ""}
        bottleLabel={t.product.imageAlt}
        orderHref="#order"
        catalogHref={to(routes.catalog)}
        tight={HOME_DIVE}
      />

      {HOME_DIVE ? (
        <LandingDive t={t} documentsHref={`${to(routes.about)}#documents`} />
      ) : (
        <>
          <WhySection t={L} />
          <StepsSection t={L} orderHref="#order" />
        </>
      )}


      {featured ? (
        <ProductSpotlight
          t={{ ...t.product, deliveryLines: t.product.deliveryLines.map((line) => format(line, delivery)) }}
          locale={locale}
          product={featured}
          checkoutHref={to(routes.checkout)}
          viewCartLabel={t.cart.viewCart}
          inCartLabel={t.catalog.inCart}
          exchangeLabels={t.catalog}
          // у варіанті з зануренням — без підпису: тоді над блоком замовлення є «підйом» із глибини
          kicker={HOME_DIVE ? undefined : L.orderKicker}
        />
      ) : null}


      <FaqSection t={L} soonest={delivery.soonest} />
      <CtaPanel t={L} href={to(routes.catalog)} />
      <RevealOnScroll />
    </>
  );
}
