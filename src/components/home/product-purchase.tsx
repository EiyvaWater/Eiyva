"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "@/components/ui/quantity-stepper";

type Labels = {
  quantityLabel: string;
  decrease: string;
  increase: string;
  totalLabel: string;
  addToCart: string;
  orderNow: string;
  soon: string;
};

/**
 * Вибір кількості й кнопки замовлення.
 * Сума тут лише для показу: на Етапі 5 справжню суму рахуватиме сервер.
 */
export function ProductPurchase({
  priceKop,
  labels,
  numberLocale,
}: {
  priceKop: number;
  labels: Labels;
  /** Локаль для форматування чисел: "uk-UA" або "ru-RU". */
  numberLocale: string;
}) {
  const [quantity, setQuantity] = useState(1);
  const total = new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 2 }).format(
    (priceKop * quantity) / 100,
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-medium text-fg-muted">{labels.quantityLabel}</p>
          <QuantityStepper
            value={quantity}
            onChange={setQuantity}
            label={labels.quantityLabel}
            decreaseLabel={labels.decrease}
            increaseLabel={labels.increase}
          />
        </div>
        <p className="text-right">
          <span className="block text-sm text-fg-muted">{labels.totalLabel}</span>
          <span className="text-h3 tabular" data-placeholder="">
            {total}&nbsp;грн
          </span>
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button size="lg" fullWidth aria-describedby="purchase-soon">
          {labels.orderNow}
        </Button>
        <Button size="lg" variant="secondary" fullWidth aria-describedby="purchase-soon">
          {labels.addToCart}
        </Button>
      </div>
      <p id="purchase-soon" className="mt-3 text-sm text-fg-muted">
        {labels.soon}
      </p>
    </div>
  );
}
