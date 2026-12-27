"use client";

import { useState, type ReactNode } from "react";
import { format, type Locale } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { PROMO } from "@/lib/pricing";
import { PackStage } from "./bottle-stage";
import { PromoAddButton } from "./promo-add-button";
import { PromoPrice } from "./promo-price";

const OPTIONS = [1, 2, 3, 4].map((n) => n * PROMO.packSize);

/** «5 + 1»: вибір кількості з перерахунком. Остаточну суму рахує сервер під час оформлення. */
export function PackChooser({
  waterKop,
  locale,
  labels,
  children,
}: {
  waterKop: number;
  locale: Locale;
  labels: { choose: string; gift: string; order: string; saving: string; insteadOf: string };
  /** Заголовок картки: стоїть між бутлями й вибором */
  children: ReactNode;
}) {
  const [qty, setQty] = useState<number>(PROMO.packSize);
  const free = Math.floor(qty / PROMO.packSize);
  return (
    <>
      <PackStage groups={free} />
      {children}
      <fieldset className="ps-choose">
        <legend>{labels.choose}</legend>
        <p className="ps-free">{format(labels.gift, { n: free })}</p>
        <div className="ps-options">
          {OPTIONS.map((n) => (
            <label key={n}>
              <input
                type="radio"
                name="pack-qty"
                value={n}
                checked={qty === n}
                onChange={() => setQty(n)}
                className="sr-only"
              />
              <span className="tabular">{n}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <PromoPrice
        price={formatMoney(waterKop * (qty - free), locale)}
        oldPrice={formatMoney(waterKop * qty, locale)}
        saving={format(labels.saving, { amount: formatMoney(waterKop * free, locale) })}
        insteadOf={labels.insteadOf}
      />
      <PromoAddButton items={[{ sku: PROMO.waterSku, qty }]} label={labels.order} />
    </>
  );
}
