"use client";

import { useId } from "react";
import { format, type Locale } from "@/i18n/config";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { Icon } from "@/components/ui/icon";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { useCart } from "./cart-provider";

export type ExchangeLabels = {
  exchangeQuestion: string;
  exchangeYes: string;
  exchangeYesHint: string;
  exchangeNo: string;
  exchangeNoHint: string;
  exchangeCount: string;
  exchangeAll: string;
  exchangeRest: string;
  decrease: string;
  increase: string;
};

/** «Усі бутлі на обмін» — більше, ніж може бути в замовленні; кошик сам обмежує числом бутлів 19 л. */
const ALL = 99;

/**
 * Вибір біля товару: є порожні бутлі на обмін (без застави) чи ні (+ застава за кожен).
 * Якщо бутлів у замовленні кілька — можна вказати, скільки саме порожніх віддасте
 * (наприклад, замовляєте 3, а порожній є 1 → застава лише за 2).
 * Це те саме значення, що й «Порожні бутлі на обмін» у кошику.
 */
export function ExchangeChoice({
  sku,
  depositKop,
  locale,
  bottles,
  labels,
  className,
}: {
  /** Товар (бутель 19 л): вибір показуємо лише тоді, коли він уже є в кошику. */
  sku: string;
  /** Застава за один бутель, у копійках. */
  depositKop: number;
  locale: Locale;
  /** Скільки бутлів 19 л буде в замовленні, поки товару ще немає в кошику (вибрана кількість). */
  bottles?: number;
  labels: ExchangeLabels;
  className?: string;
}) {
  const cart = useCart();
  const name = useId();
  // скільки бутлів із заставою: з кошика, а якщо їх там ще немає — вибрана на сторінці кількість
  const total = Math.max(cart.quote.returnable, bottles ?? 1, 1);
  const stored = cart.ready ? cart.storedReturnBottles : 0;
  const exchange = stored > 0;
  const exchanged = Math.min(stored, total);
  const rest = total - exchanged;
  const money = (kop: number) => formatMoney(kop, locale);

  // Поки клієнт не вибрав жодного бутля — питання про обмін зайве.
  if (!cart.ready || cart.qtyOf(sku) === 0) return null;

  const option = (active: boolean, title: string, hint: string, onSelect: () => void, value: string) => (
    <label
      className={cn(
        "relative flex min-h-16 cursor-pointer flex-col justify-center rounded-field px-4 py-2.5 ring-inset transition-colors",
        active ? "bg-primary/8 ring-2 ring-link" : "bg-surface ring-1 ring-line hover:bg-surface-2",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={active}
        onChange={onSelect}
        disabled={!cart.ready}
        className="peer sr-only"
      />
      <span className="flex items-center gap-2 text-[0.9375rem] font-semibold">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-5 shrink-0 items-center justify-center rounded-full ring-2 ring-inset",
            active ? "bg-link text-page ring-link" : "ring-line",
          )}
        >
          {active ? <Icon name="check" className="size-3.5" strokeWidth={3} /> : null}
        </span>
        {title}
      </span>
      <span className="mt-0.5 pl-7 text-sm text-fg-muted" data-placeholder={value === "no" ? "" : undefined}>
        {hint}
      </span>
      <span className="pointer-events-none absolute inset-0 rounded-field peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-turquoise-400" />
    </label>
  );

  return (
    <fieldset className={cn("@container min-w-0", className)}>
      <legend className="mb-2 text-sm font-medium text-fg-muted">{labels.exchangeQuestion}</legend>
      <div className="grid gap-2 @md:grid-cols-2">
        {option(
          exchange,
          labels.exchangeYes,
          labels.exchangeYesHint,
          () => cart.setReturnBottles(ALL),
          "yes",
        )}
        {option(
          !exchange,
          labels.exchangeNo,
          format(labels.exchangeNoHint, { amount: money(depositKop) }),
          () => cart.setReturnBottles(0),
          "no",
        )}
      </div>

      {/* Обмін частини бутлів: замовляєте 3, порожній є 1 */}
      {exchange && total > 1 ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-field bg-surface-2/60 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">{labels.exchangeCount}</p>
            <p
              className="text-sm text-fg-muted"
              data-placeholder={rest > 0 ? "" : undefined}
              aria-live="polite"
            >
              {rest > 0
                ? format(labels.exchangeRest, { count: rest, amount: money(rest * depositKop) })
                : format(labels.exchangeAll, { count: total })}
            </p>
          </div>
          <QuantityStepper
            value={exchanged}
            min={1}
            max={total}
            onChange={(n) => cart.setReturnBottles(n >= total ? ALL : n)}
            label={labels.exchangeCount}
            decreaseLabel={labels.decrease}
            increaseLabel={labels.increase}
            className="scale-90"
          />
        </div>
      ) : null}
    </fieldset>
  );
}
