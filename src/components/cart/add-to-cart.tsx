"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { format, type Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { cn } from "@/lib/cn";
import { useCart } from "./cart-provider";
import { ExchangeChoice, type ExchangeLabels } from "./exchange-choice";

type Labels = { add: string; addAria: string; quantity: string; decrease: string; increase: string };

/** Кнопка «Додати» на картці товару; коли товар уже в кошику — перетворюється на вибір кількості. */
export function AddToCart({
  sku,
  name,
  labels,
  block = false,
  size,
}: {
  sku: string;
  name: string;
  labels: Labels;
  /** На всю ширину картки (кнопка й вибір кількості однакові за розміром — нічого не «стрибає»). */
  block?: boolean;
  size?: "md" | "lg";
}) {
  const cart = useCart();
  const qty = cart.ready ? cart.qtyOf(sku) : 0;

  if (qty > 0) {
    return (
      <QuantityStepper
        value={qty}
        min={0}
        onChange={(n) => cart.setQty(sku, n)}
        label={`${labels.quantity}: ${name}`}
        decreaseLabel={labels.decrease}
        increaseLabel={labels.increase}
        className={block ? cn("flex w-full justify-between", size === "lg" && "h-14") : undefined}
      />
    );
  }

  return (
    <Button
      onClick={() => cart.add(sku)}
      aria-label={format(labels.addAria, { name })}
      disabled={!cart.ready}
      fullWidth={block}
      size={size}
      // висота як у вибору кількості (52 px), щоб після натискання нічого не зсувалося
      className={block && size !== "lg" ? "h-[52px]!" : undefined}
    >
      <Icon name="plus" className="size-5" strokeWidth={2} />
      {labels.add}
    </Button>
  );
}

type PurchaseLabels = Labels & { addToCart: string; buyNow: string; viewCart: string; inCart: string };

/**
 * Блок покупки на сторінці товару: кількість + «Купити зараз» (одразу до оформлення) + «Додати в кошик» (відкриває шторку).
 * Вибір кількості видно завжди (мінімум 1): поки товару немає в кошику — це «чернетка», після додавання — кількість у кошику.
 * Тож «−» на одиниці нічого не ховає; прибрати товар можна в кошику.
 */
export function ProductBuyBox({
  sku,
  name,
  labels,
  checkoutHref,
  exchange,
  startEmpty = false,
}: {
  sku: string;
  name: string;
  labels: PurchaseLabels;
  checkoutHref: string;
  /** Для бутля із заставою — вибір «є порожні на обмін / ні». */
  exchange?: { depositKop: number; locale: Locale; labels: ExchangeLabels };
  /** Головна: лічильник починається з 0 і одразу керує кошиком (+ додає, − до 0 прибирає). */
  startEmpty?: boolean;
}) {
  const cart = useCart();
  const router = useRouter();
  const [draft, setDraft] = useState(1);
  const inCart = cart.ready ? cart.qtyOf(sku) : 0;
  const value = startEmpty ? inCart : inCart > 0 ? inCart : draft;
  /** Скільки покласти в кошик кнопками, якщо товару там ще немає. */
  const toAdd = startEmpty ? 1 : draft;

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-fg-muted">{labels.quantity}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <QuantityStepper
          value={value}
          min={startEmpty ? 0 : 1}
          onChange={(n) => {
            if (inCart > 0 || startEmpty) {
              if (inCart === 0) cart.add(sku, n);
              else cart.setQty(sku, n);
            } else setDraft(n);
          }}
          label={`${labels.quantity}: ${name}`}
          decreaseLabel={labels.decrease}
          increaseLabel={labels.increase}
        />
        {inCart > 0 ? (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
            <Icon name="check" className="size-4" strokeWidth={2} />
            {labels.inCart}
          </span>
        ) : null}
      </div>
      {exchange ? (
        <ExchangeChoice
          sku={sku}
          depositKop={exchange.depositKop}
          locale={exchange.locale}
          bottles={value}
          labels={exchange.labels}
          className="mt-5"
        />
      ) : null}
      {/* data-order-actions — сюди «доїжджає» прокрутка після «Замовити воду» (головна) */}
      <div data-order-actions="" className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button
          size="lg"
          fullWidth
          disabled={!cart.ready}
          onClick={() => {
            if (inCart === 0) cart.add(sku, toAdd);
            router.push(checkoutHref);
          }}
        >
          {labels.buyNow}
        </Button>
        <Button
          size="lg"
          variant="secondary"
          fullWidth
          disabled={!cart.ready}
          onClick={() => {
            if (inCart === 0) cart.add(sku, toAdd);
            cart.openSheet();
          }}
        >
          {inCart > 0 ? labels.viewCart : labels.addToCart}
        </Button>
      </div>
    </div>
  );
}
