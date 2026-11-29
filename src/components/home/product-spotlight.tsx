import type React from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import { formatMoney } from "@/lib/format";
import type { Product } from "@/lib/catalog";
import { ProductBuyBox } from "@/components/cart/add-to-cart";
import type { ExchangeLabels } from "@/components/cart/exchange-choice";
import { Icon } from "@/components/ui/icon";
import Image from "next/image";
import { BottleArt } from "./bottle-art";
import { Bottle3D } from "@/components/landing/bottle-3d/bottle-3d";
import { DepthMark } from "./depth-mark";

/** Сцена 5 — підйом до світла і замовлення. Блок з id="order" — сюди ведуть усі кнопки «Замовити воду». */
export function ProductSpotlight({
  t,
  locale,
  product,
  checkoutHref,
  viewCartLabel,
  inCartLabel,
  exchangeLabels,
  kicker,
  bottle3d = false,
  art,
}: {
  t: Messages["product"];
  locale: Locale;
  /** Головний товар — бутель 19 л із каталогу (ціна й застава звідти ж). */
  product: Product;
  checkoutHref: string;
  viewCartLabel: string;
  inCartLabel: string;
  exchangeLabels: ExchangeLabels;
  /** Простий вигляд для головної в стилі макета: без «підйому з глибини», над заголовком — цей підпис. */
  kicker?: string;
  /** Замість малюнка — живий 3D-бутель (вантажиться заздалегідь, поки людина гортає сторінку) */
  bottle3d?: boolean;
  /** Своє зображення замість малюнка (головна: справжній бутель — кінцевий кадр фільму) */
  art?: React.ReactNode;
}) {
  const price = formatMoney(product.priceKop, locale);

  return (
    <section aria-labelledby="order-title">
      {/* Підйом із глибини до світла */}
      {kicker ? null : <div aria-hidden="true" className="depth-rise h-[42svh] min-h-64" />}

      {/* Якір #order — на самому блоці замовлення, а не на декоративному переході вище;
          відступ від шапки задає scroll-padding-top у globals.css, тут — лише трохи «повітря» */}
      <div
        id="order"
        className={kicker ? "scroll-mt-6 py-16 lg:py-24" : "scroll-mt-6 bg-page pb-20 lg:pb-32"}
      >
        <div className="container-page">
          {kicker ? (
            <p className="text-xs font-extrabold tracking-[0.12em] text-primary uppercase">{kicker}</p>
          ) : (
            <DepthMark value={t.depth} className="text-accent" />
          )}
          <h2 id="order-title" data-reveal="" className="mt-6 text-h2">
            {t.sectionTitle}
          </h2>

          <div
            data-reveal=""
            style={{ "--i": 1 } as React.CSSProperties}
            className="mt-10 grid gap-8 md:grid-cols-2 md:items-center lg:gap-16"
          >
            {art ?? (
              <div className="flex items-center justify-center rounded-block bg-gradient-to-b from-surface to-surface-2 px-6 py-8 lg:py-16">
                {bottle3d ? (
                  <div className="oc-bottle-box">
                    <Bottle3D
                      lazy
                      label={t.imageAlt}
                      fallback={
                        <Image
                          src="/images/bottle/eiyva-bottle-hero.v2.webp"
                          alt=""
                          width={1034}
                          height={1080}
                          sizes="(min-width: 768px) 420px, 90vw"
                          className="absolute top-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2"
                        />
                      }
                    />
                  </div>
                ) : (
                  <BottleArt label={t.imageAlt} className="h-auto w-[min(58%,280px)] md:w-[min(70%,300px)]" />
                )}
              </div>
            )}

            <div>
              <h3 className="text-h3">{t.name}</h3>
              <p className="mt-2 text-fg-muted">{t.description}</p>

              <p className="mt-6 flex items-baseline gap-3">
                <span className="text-sm text-fg-muted">{t.priceLabel}</span>
                <span
                  className="text-[2rem] leading-none font-semibold tracking-[-0.02em] tabular"
                  data-placeholder=""
                >
                  {price}
                </span>
              </p>

              <div className="mt-6 border-t border-line pt-2">
                <ProductBuyBox
                  sku={product.sku}
                  name={product.name[locale]}
                  checkoutHref={checkoutHref}
                  startEmpty
                  exchange={
                    product.depositKop > 0
                      ? { depositKop: product.depositKop, locale, labels: exchangeLabels }
                      : undefined
                  }
                  labels={{
                    add: t.addToCart,
                    addAria: t.addToCart,
                    addToCart: t.addToCart,
                    buyNow: t.orderNow,
                    viewCart: viewCartLabel,
                    inCart: inCartLabel,
                    quantity: t.quantityLabel,
                    decrease: t.decrease,
                    increase: t.increase,
                  }}
                />
              </div>

              <div className="mt-8 rounded-card bg-surface p-5 shadow-soft">
                <p className="flex items-center gap-2 font-semibold">
                  <Icon name="truck" className="size-6 text-link" />
                  {t.deliveryTitle}
                </p>
                <ul className="mt-3 grid gap-2 text-[0.9375rem] text-fg-muted" data-placeholder="">
                  {t.deliveryLines.map((line) => (
                    <li key={line} className="flex items-center gap-2">
                      <Icon name="check" className="size-4 text-accent" strokeWidth={2} />
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
