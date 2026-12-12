import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import type { Product } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { AddToCart } from "@/components/cart/add-to-cart";
import { ExchangeChoice } from "@/components/cart/exchange-choice";
import { Icon } from "@/components/ui/icon";
import "./product-showcase.css";

/**
 * Головний товар каталогу — вода 19 л. Без картки й рамки, як і вітрина нижче: студійне фото бутля
 * з легкою анімацією і поруч ціна, обмін і кнопка.
 */
export function WaterFeature({
  product,
  href,
  locale,
  t,
}: {
  product: Product;
  href: string;
  locale: Locale;
  t: Messages["catalog"];
}) {
  const name = product.name[locale];
  return (
    <section id={product.category} aria-labelledby="wf-title" className="wf scroll-mt-24">
      <div className="wf-stage">
        <span className="wf-glow" aria-hidden="true" />
        <div className="wf-bottle">
          {/* студійне фото бутля (рівно), легко «дихає» — без 3D, вантажиться миттєво */}
          {/* два кадри під тему: світле студійне фото — для світлої, «нічне» — для темної */}
          <Image
            src="/images/bottle/eiyva-19-light.v10.webp"
            alt={name}
            width={702}
            height={1200}
            priority
            sizes="(min-width: 1024px) 320px, 50vw"
            className="wf-bottle-img wf-bottle-img--light"
          />
          <Image
            src="/images/bottle/eiyva-19-upright.v1.webp"
            alt=""
            width={702}
            height={1200}
            sizes="(min-width: 1024px) 300px, 50vw"
            className="wf-bottle-img wf-bottle-img--dark"
          />
        </div>
        <span className="wf-shadow" aria-hidden="true" />
      </div>

      <div className="wf-info">
        <p className="wf-kicker">
          <Icon name="drop" className="size-3.5" strokeWidth={2} />
          {t.featuredBadge}
        </p>
        <h2 id="wf-title" className="wf-name">
          <Link href={href}>{name}</Link>
        </h2>
        <p className="wf-desc">{product.description[locale]}</p>
        <ul className="wf-points">
          {t.featuredPoints.map((point) => (
            <li key={point}>
              <Icon name="check" className="size-4 shrink-0" strokeWidth={2} />
              {point}
            </li>
          ))}
        </ul>
        <p className="wf-price" data-placeholder="">
          <strong>{formatMoney(product.priceKop, locale)}</strong>
          <span>{format(t.perUnit, { unit: product.unit[locale] })}</span>
        </p>
        {product.depositKop > 0 ? (
          <>
            <ExchangeChoice
              sku={product.sku}
              depositKop={product.depositKop}
              locale={locale}
              labels={t}
              className="mt-4"
            />
            {/* як працює обмін — коротко, поруч із вибором; розгортається за потреби */}
            <details className="wf-how">
              <summary>
                <Icon name="repeat" className="size-4 shrink-0" strokeWidth={2} />
                {t.exchangeTitle}
                <span className="wf-how-plus" aria-hidden="true" />
              </summary>
              <ol>
                {t.exchangeSteps.map((step, i) => (
                  <li key={step}>
                    <b>{String(i + 1).padStart(2, "0")}</b>
                    {step}
                  </li>
                ))}
              </ol>
              <p>{t.exchangeNote}</p>
            </details>
          </>
        ) : null}
        <div className="wf-buy">
          <AddToCart
            sku={product.sku}
            name={name}
            labels={{
              add: t.add,
              addAria: t.addAria,
              quantity: t.quantity,
              decrease: t.decrease,
              increase: t.increase,
            }}
            block
            size="lg"
          />
        </div>
      </div>
    </section>
  );
}
