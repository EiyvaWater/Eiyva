"use client";

import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/badge";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { ProductArt } from "@/components/catalog/product-art";
import { useCart } from "./cart-provider";

export type CartViewLabels = Messages["cart"] & { decrease: string; increase: string };

type Props = {
  locale: Locale;
  labels: CartViewLabels;
  hrefs: { checkout: string; catalog: string; product: (slug: string) => string };
  /** Викликається при переході за посиланням (закрити шторку). */
  onNavigate?: () => void;
  /** compact — у шторці; full — на сторінці /koshyk (дві колонки на lg). */
  variant?: "compact" | "full";
};

/** Вміст кошика: товари, обмін бутлів, підсумок і кнопка оформлення. Спільний для шторки й сторінки. */
export function CartView({ locale, labels, hrefs, onNavigate, variant = "compact" }: Props) {
  const cart = useCart();
  const money = (kop: number) => formatMoney(kop, locale);

  if (!cart.ready) {
    return (
      <div aria-busy="true" className="grid gap-3 py-4">
        <span className="sr-only">{labels.loading}</span>
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-surface-2 text-link">
          <Icon name="cart" className="size-8" />
        </span>
        <p className="mt-5 text-lg font-semibold">{labels.empty}</p>
        <p className="mt-1 text-fg-muted">{labels.emptyText}</p>
        <Link href={hrefs.catalog} onClick={onNavigate} className={buttonClass({ className: "mt-6" })}>
          {labels.toCatalog}
        </Link>
      </div>
    );
  }

  const { quote } = cart;
  const full = variant === "full";

  return (
    <div className={cn(full && "grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start lg:gap-12")}>
      <div>
        <ul className="divide-y divide-line">
          {quote.lines.map((line) => {
            const product = cart.products.get(line.sku);
            if (!product) return null;
            return (
              <li key={line.sku} className="flex gap-4 py-4">
                <Link
                  href={hrefs.product(product.slug)}
                  onClick={onNavigate}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="flex size-20 shrink-0 items-center justify-center rounded-card bg-gradient-to-b from-surface to-surface-2 p-2"
                >
                  <ProductArt kind={product.art} label="" className="h-full w-auto" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={hrefs.product(product.slug)}
                      onClick={onNavigate}
                      className="font-semibold hover:text-link"
                    >
                      {product.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => cart.remove(line.sku)}
                      aria-label={format(labels.removeAria, { name: product.name })}
                      className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
                    >
                      <Icon name="trash" className="size-5" />
                    </button>
                  </div>
                  <p className="text-sm text-fg-muted tabular">
                    {money(line.unitKop)} / {product.unit}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <QuantityStepper
                      value={line.qty}
                      onChange={(qty) => cart.setQty(line.sku, qty)}
                      max={99}
                      label={format(labels.quantityAria, { name: product.name })}
                      decreaseLabel={labels.decrease}
                      increaseLabel={labels.increase}
                      className="scale-90 origin-left"
                    />
                    <span className="font-semibold tabular">{money(line.totalKop)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {quote.returnable > 0 ? (
          <div className="mt-2 rounded-card bg-surface p-4 shadow-soft">
            <p className="flex items-center gap-2 font-semibold">
              <Icon name="repeat" className="size-5 text-link" />
              {labels.returnTitle}
            </p>
            <p className="mt-1 text-sm text-fg-muted">{labels.returnHint}</p>
            <QuantityStepper
              value={quote.returnBottles}
              onChange={cart.setReturnBottles}
              min={0}
              max={quote.returnable}
              label={labels.returnAria}
              decreaseLabel={labels.decrease}
              increaseLabel={labels.increase}
              className="mt-3"
            />
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "mt-6",
          full && "lg:sticky lg:top-24 lg:mt-0 lg:rounded-block lg:bg-surface lg:p-6 lg:shadow-soft",
        )}
      >
        <dl className="grid gap-2 text-[0.9375rem]">
          <div className="flex justify-between gap-4">
            <dt className="text-fg-muted">{labels.goods}</dt>
            <dd className="tabular">{money(quote.goodsKop)}</dd>
          </div>
          {quote.promo ? (
            <div className="flex justify-between gap-4 font-medium text-success">
              <dt>{format(labels.discount, { name: labels.promoNames[quote.promo.code] })}</dt>
              <dd className="whitespace-nowrap tabular">−{money(quote.discountKop)}</dd>
            </div>
          ) : null}
          {quote.depositKop > 0 ? (
            <div className="flex justify-between gap-4">
              <dt className="text-fg-muted">{labels.deposit}</dt>
              <dd className="tabular">{money(quote.depositKop)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4">
            <dt className="text-fg-muted">{labels.delivery}</dt>
            <dd className={cn("tabular", quote.deliveryKop === 0 && "font-medium text-success")}>
              {quote.deliveryKop === 0 ? labels.free : money(quote.deliveryKop)}
            </dd>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="font-semibold">{labels.total}</dt>
            <dd className="text-h3 tabular">{money(quote.totalKop)}</dd>
          </div>
        </dl>

        {quote.promo?.code === "STARTER" ? (
          <p className="mt-3 text-sm text-fg-muted">{labels.starterNote}</p>
        ) : null}
        {cart.oneToFreeBottle ? (
          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-link">
            <Icon name="tag" className="size-4 shrink-0" />
            {labels.packHint}
          </p>
        ) : null}
        {quote.freeDeliveryLeftBottles > 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-fg-muted">
            <Icon name="truck" className="size-4 shrink-0 text-link" />
            {format(labels.freeLeft, { count: String(quote.freeDeliveryLeftBottles) })}
          </p>
        ) : null}

        <Link
          href={hrefs.checkout}
          onClick={onNavigate}
          className={buttonClass({ size: "lg", fullWidth: true, className: "mt-5" })}
        >
          {labels.checkout}
        </Link>
        <p className="mt-3 text-xs text-fg-muted">{labels.pricesNote}</p>
      </div>
    </div>
  );
}
