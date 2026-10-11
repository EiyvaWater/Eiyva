import type React from "react";
import type { Locale } from "@/i18n/config";
import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import { formatMoney } from "@/lib/format";
import { featuredProduct } from "@/lib/site";
import { Icon } from "@/components/ui/icon";
import { BottleArt } from "./bottle-art";
import { DepthMark } from "./depth-mark";
import { ProductPurchase } from "./product-purchase";

/** Сцена 5 — підйом до світла і замовлення. Блок з id="order" — сюди ведуть усі кнопки «Замовити воду». */
export function ProductSpotlight({ t, locale }: { t: Messages["product"]; locale: Locale }) {
  const price = formatMoney(featuredProduct.priceKop, locale);
  const deposit = formatMoney(featuredProduct.depositKop, locale);

  return (
    <section aria-labelledby="order-title">
      {/* Підйом із глибини до світла */}
      <div aria-hidden="true" className="depth-rise h-[42svh] min-h-64" />

      {/* Якір #order — на самому блоці замовлення, а не на декоративному переході вище;
          відступ від шапки задає scroll-padding-top у globals.css, тут — лише трохи «повітря» */}
      <div id="order" className="scroll-mt-6 bg-page pb-20 lg:pb-32">
        <div className="container-page">
          <DepthMark value={t.depth} className="text-accent" />
          <h2 id="order-title" data-reveal="" className="mt-6 text-h2">
            {t.sectionTitle}
          </h2>

          <div
            data-reveal=""
            style={{ "--i": 1 } as React.CSSProperties}
            className="mt-10 grid gap-8 md:grid-cols-2 md:items-center lg:gap-16"
          >
            <div className="flex items-center justify-center rounded-block bg-gradient-to-b from-surface to-surface-2 px-6 py-8 lg:py-16">
              <BottleArt label={t.imageAlt} className="h-auto w-[min(46%,280px)] md:w-[min(62%,280px)]" />
            </div>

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
              <p className="mt-2 text-sm text-fg-muted" data-placeholder="">
                {format(t.depositNote, { amount: deposit })}
              </p>

              <div className="mt-8 border-t border-line pt-6">
                <ProductPurchase
                  priceKop={featuredProduct.priceKop}
                  numberLocale={locale === "uk" ? "uk-UA" : "ru-RU"}
                  labels={{
                    quantityLabel: t.quantityLabel,
                    decrease: t.decrease,
                    increase: t.increase,
                    totalLabel: t.totalLabel,
                    addToCart: t.addToCart,
                    orderNow: t.orderNow,
                    soon: t.soon,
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
