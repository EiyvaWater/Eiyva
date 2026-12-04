"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { format, type Locale } from "@/i18n/config";
import { useCart } from "@/components/cart/cart-provider";
import { Icon } from "@/components/ui/icon";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import {
  DELIVERY_SLOTS,
  kyivDate,
  kyivMinutes,
  sameDayOpen,
  slotsFor,
  type SameDayRule,
} from "@/lib/checkout/slots";
import { formatMoney } from "@/lib/format";

type DeadlineLabels = {
  deadlineToday: string;
  deadlineTomorrow: string;
  leftHours: string;
  leftMinutes: string;
};

/** Скільки часу лишилось до відсічки «день у день» — або коли найближча доставка. null — сьогодні вже не встигаємо. */
function deadlineText(now: Date, rule: SameDayRule, t: DeadlineLabels): string {
  const firstSlot = `${DELIVERY_SLOTS[0].split("-")[0]}:00`;
  const today = kyivDate(now);
  if (!sameDayOpen(now, rule) || slotsFor(today, now, rule).length === 0) {
    return format(t.deadlineTomorrow, { time: firstSlot });
  }
  const [h, m] = rule.cutoff.split(":").map(Number);
  const left = Math.max(1, h * 60 + m - kyivMinutes(now));
  const hours = Math.floor(left / 60);
  const minutes = left % 60;
  const leftText =
    hours > 0
      ? format(t.leftHours, { h: String(hours), m: String(minutes) })
      : format(t.leftMinutes, { m: String(minutes) });
  return format(t.deadlineToday, { left: leftText });
}

/**
 * Живий дедлайн доставки за київським часом (правило з налаштувань магазину, без вигаданих таймерів).
 * На сервері й до гідратації — статичний текст (fallback), потім оновлюється щохвилини.
 */
export function SameDayDeadline({
  rule,
  labels,
  fallback,
  className,
}: {
  rule: SameDayRule;
  labels: DeadlineLabels;
  fallback: string;
  className?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setText(deadlineText(new Date(), rule, labels));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [rule, labels]);
  return (
    <span className={className} aria-live="off">
      {text ?? fallback}
    </span>
  );
}

type OrderLabels = {
  heroQty: string;
  heroOrder: string;
  heroFreeYes: string;
  heroFreeHint: string;
  heroDeposit: string;
  decrease: string;
  increase: string;
};

/**
 * Замовлення просто на першому екрані: кількість (типово — стільки, скільки треба для безкоштовної доставки)
 * і кнопка з сумою. Кладе воду в кошик (наявний кошик, без змін логіки) і веде до оформлення.
 */
export function HeroOrder({
  sku,
  name,
  priceKop,
  depositKop,
  freeFromBottles,
  checkoutHref,
  locale,
  labels,
}: {
  sku: string;
  name: string;
  priceKop: number;
  depositKop: number;
  freeFromBottles: number;
  checkoutHref: string;
  locale: Locale;
  labels: OrderLabels;
}) {
  const cart = useCart();
  const router = useRouter();
  const inCart = cart.ready ? cart.qtyOf(sku) : 0;
  // поки людина нічого не міняла: вода вже в кошику — та кількість, інакше стільки, скільки треба для безкоштовної доставки
  const [draft, setQty] = useState<number | null>(null);
  const qty = draft ?? (inCart > 0 ? inCart : Math.max(1, freeFromBottles));

  const free = qty >= freeFromBottles;
  const order = () => {
    // кошик ще читає localStorage (перші миті після завантаження) — не перезаписуємо його
    if (!cart.ready) return;
    if (inCart > 0) cart.setQty(sku, qty);
    else cart.add(sku, qty);
    router.push(checkoutHref);
  };

  return (
    <div className="oc-order">
      <div className="oc-order-row">
        <span className="oc-order-label" id="hero-qty-label">
          {labels.heroQty}
        </span>
        <QuantityStepper
          value={qty}
          min={1}
          onChange={(n) => setQty(Math.max(1, n))}
          label={`${labels.heroQty}: ${name}`}
          decreaseLabel={labels.decrease}
          increaseLabel={labels.increase}
          className="oc-order-stepper"
        />
      </div>
      <button type="button" onClick={order} className="oc-order-cta btn-glow" data-magnet="">
        {format(labels.heroOrder, { amount: formatMoney(priceKop * qty, locale) })}
        <Icon name="arrowDown" className="size-5 -rotate-90" strokeWidth={2} />
      </button>
      <p className={free ? "oc-order-hint is-free" : "oc-order-hint"} aria-live="polite">
        <Icon name={free ? "check" : "truck"} className="size-4 shrink-0" strokeWidth={2} />
        {free ? labels.heroFreeYes : format(labels.heroFreeHint, { n: String(freeFromBottles - qty) })}
      </p>
      {depositKop > 0 ? (
        <p className="oc-order-deposit">
          {format(labels.heroDeposit, { amount: formatMoney(depositKop, locale) })}
        </p>
      ) : null}
    </div>
  );
}
