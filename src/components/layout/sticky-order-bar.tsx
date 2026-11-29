"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ComponentProps } from "react";
import { ButtonLink } from "@/components/ui/button";
import { IconLink } from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";
import { format, type Locale } from "@/i18n/config";
import { formatMoney } from "@/lib/format";
import { Icon } from "@/components/ui/icon";
import { useCart } from "@/components/cart/cart-provider";
import { OrderLink } from "./order-link";

/**
 * Липка панель «Замовити воду» + телефон (лише на телефонах).
 * На головній з'являється, коли перший екран прокручено, і ховається біля блоку замовлення.
 * На інших сторінках видна одразу.
 * Поки людина вводить текст (відкрита клавіатура), панель ховається, щоб не закривати поле.
 * Відступи враховують «вирізи» екрана iPhone (safe-area) знизу й з боків.
 *
 * Коли в кошику є товари — панель перетворюється на «кошик + Оформити» і видна завжди
 * (на комп'ютері — плаваюча «пігулка» внизу праворуч), щоб із каталогу одразу перейти до оформлення.
 */
/** Панель залежить від адреси сторінки (usePathname) — на динамічних сторінках з'являється після завантаження. */
export function StickyOrderBar(props: ComponentProps<typeof StickyOrderBarInner>) {
  return (
    <Suspense fallback={null}>
      <StickyOrderBarInner {...props} />
    </Suspense>
  );
}

function StickyOrderBarInner({
  orderHref,
  phoneHref,
  checkoutHref,
  locale,
  labels,
}: {
  orderHref: string;
  phoneHref: string;
  checkoutHref: string;
  locale: Locale;
  labels: {
    order: string;
    call: string;
    checkout: string;
    checkoutLong: string;
    cartSummary: string;
    openCart: string;
  };
}) {
  const cart = useCart();
  const [visible, setVisible] = useState(false);
  const [typing, setTyping] = useState(false);
  // Шапка й підвал не перемонтовуються між сторінками, тож перевіряємо заново після кожного переходу.
  const pathname = usePathname();

  useEffect(() => {
    const hero = document.getElementById("hero");
    const order = document.getElementById("order");
    if (!hero) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }

    let heroInView = true;
    let orderInView = false;
    const update = () => setVisible(!heroInView && !orderInView);

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) heroInView = entry.isIntersecting;
        if (entry.target === order) orderInView = entry.isIntersecting;
      }
      update();
    });
    observer.observe(hero);
    if (order) observer.observe(order);
    return () => observer.disconnect();
  }, [pathname]);

  // клавіатура: фокус у текстовому полі → ховаємо панель
  useEffect(() => {
    const isTextField = (el: EventTarget | null) =>
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLSelectElement ||
      (el instanceof HTMLInputElement &&
        !["button", "submit", "reset", "checkbox", "radio", "range", "color", "file"].includes(el.type));
    const onIn = (e: FocusEvent) => setTyping(isTextField(e.target));
    const onOut = (e: FocusEvent) => {
      if (!isTextField(e.relatedTarget)) setTyping(false);
    };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);

  const hasCart = cart.ready && cart.count > 0;
  const shown = (visible || hasCart) && !typing;
  const values = { count: cart.count, total: formatMoney(cart.quote.totalKop, locale) };

  // У кошику й на оформленні панель лише заважає — там своя головна кнопка.
  if (/\/(koshyk|oformlennia)$/.test(pathname)) return null;

  return (
    <>
      {/* Місце під панеллю в самому низу сторінки — щоб вона не закривала кінець підвалу й кнопки.
          Телефон: панель ~72 px + «виріз» iPhone; комп'ютер: лише коли видна «пігулка» кошика. */}
      <div
        aria-hidden="true"
        className={cn("h-[calc(76px+env(safe-area-inset-bottom))] md:h-0", hasCart && "md:h-24")}
      />
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t border-line/60 bg-page/85 backdrop-blur-md md:hidden",
          "pt-3 pr-[max(16px,env(safe-area-inset-right))] pb-[max(12px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))]",
          "transition-transform duration-300 ease-out-soft",
          shown ? "translate-y-0" : "pointer-events-none translate-y-full",
        )}
        aria-hidden={shown ? undefined : true}
        inert={!shown}
      >
        {hasCart ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={cart.openSheet}
              aria-label={format(labels.openCart, values)}
              className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-surface px-4 text-left ring-1 ring-line ring-inset"
            >
              <Icon name="cart" className="size-5 shrink-0 text-link" />
              <span className="truncate font-semibold tabular">{format(labels.cartSummary, values)}</span>
            </button>
            <ButtonLink href={checkoutHref} className="shrink-0">
              {labels.checkout}
            </ButtonLink>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <IconLink
              href={phoneHref}
              icon="phone"
              label={labels.call}
              className="size-12 bg-surface text-link ring-1 ring-inset ring-line"
            />
            <OrderLink href={orderHref} fullWidth>
              {labels.order}
            </OrderLink>
          </div>
        )}
      </div>

      {/* Комп'ютер і планшет: плаваюча панель кошика */}
      <div
        className={cn(
          "fixed right-6 bottom-6 z-30 hidden items-center gap-2 rounded-full bg-surface/95 p-1.5 shadow-lift ring-1 ring-line backdrop-blur-md md:flex",
          "transition-[opacity,transform] duration-300 ease-out-soft",
          hasCart ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
        )}
        aria-hidden={hasCart ? undefined : true}
        inert={!hasCart}
      >
        <button
          type="button"
          onClick={cart.openSheet}
          aria-label={format(labels.openCart, values)}
          className="flex h-11 items-center gap-2.5 rounded-full px-4 font-semibold tabular transition-colors hover:bg-surface-2"
        >
          <Icon name="cart" className="size-5 text-link" />
          {format(labels.cartSummary, values)}
        </button>
        <ButtonLink href={checkoutHref} className="h-11! px-5!">
          {labels.checkoutLong}
          <Icon name="chevronLeft" className="size-4 rotate-180" strokeWidth={2} />
        </ButtonLink>
      </div>
    </>
  );
}
