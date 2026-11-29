import type { Metadata } from "next";
import Image from "next/image";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { format } from "@/i18n/config";
import { getProductBySku, getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { MotionLayer } from "@/components/motion/motion-layer";
import { ProductSpotlight } from "@/components/home/product-spotlight";
import { CompositionSection, HowSection } from "@/components/blue/blue-home";
import { HeroDive } from "@/components/blue/hero-dive";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.home, {
    title: { absolute: t.meta.homeTitle },
    description: t.meta.homeDescription,
  });
}

/**
 * Головна (гілка design/motion-v2-build), дизайн «BLUEPRINT / From the depth» (src/styles/blue.css):
 * перший екран HeroDive (фільм за прокруткою: бутель над морем → сплеск → під воду; день/ніч за темою)
 * → «глибина»: замовлення → як це працює → склад → футер-«дно». Один H1; весь текст — серверний HTML.
 */
export default async function HomePage() {
  const { locale, t } = await getDictionary();
  const [featured, sameDay] = await Promise.all([getProductBySku("EIYVA-19"), getSameDayRule()]);
  const delivery = deliveryTexts(t.delivery, sameDay);
  const L = t.landing;
  const to = (path: string) => localizePath(locale, path);

  return (
    <>
      <HeroDive
        m={t.motionHome}
        spec={L.specs[0]}
        specs={L.specs}
        deliveryLabel={t.nav.delivery}
        soonest={delivery.soonest}
        orderHref="#order"
        ctaLabel={L.ctaOrder}
      />
      {/* далі — «глибина»: та сама вода, що й у кінці фільму, темніє до «дна» (футера) */}
      <div className="bx-deep bx-chrome-vars">
        {featured ? (
          <div className="bx-order">
            <ProductSpotlight
              t={{
                ...t.product,
                deliveryLines: t.product.deliveryLines.map((line) => format(line, delivery)),
              }}
              locale={locale}
              product={featured}
              checkoutHref={to(routes.checkout)}
              viewCartLabel={t.cart.viewCart}
              inCartLabel={t.catalog.inCart}
              exchangeLabels={t.catalog}
              kicker={L.orderKicker}
              art={
                <figure className="bx-glass bx-order-art">
                  {/* справжній бутель — кінцевий кадр фільму (день / ніч за темою) */}
                  <Image
                    sizes="(min-width: 768px) 45vw, 90vw"
                    src="/media/hero/v3/day/film-mobile/0361.webp"
                    alt={t.product.imageAlt}
                    className="bx-order-art--day"
                    width={720}
                    height={1280}
                  />
                  <Image
                    sizes="(min-width: 768px) 45vw, 90vw"
                    src="/media/hero/v3/night/film-mobile/0361.webp"
                    alt=""
                    aria-hidden="true"
                    className="bx-order-art--night"
                    width={720}
                    height={1280}
                  />
                </figure>
              }
            />
          </div>
        ) : null}
        <HowSection m={t.motionHome} l={L} orderHref="#order" />
        <CompositionSection m={t.motionHome} q={t.quality} docsHref={to(routes.about)} />
      </div>

      <MotionLayer />
    </>
  );
}
