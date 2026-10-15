"use client";

import type { Locale } from "@/i18n/config";
import { format } from "@/i18n/config";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/ui/sheet";
import { useCart } from "./cart-provider";
import { CartView, type CartViewLabels } from "./cart-view";

type Props = {
  locale: Locale;
  labels: CartViewLabels & { cartLabel: string; cartCount: string };
  hrefs: { cart: string; checkout: string; catalog: string; productBase: string };
};

/**
 * Кнопка кошика в шапці з лічильником. Без JavaScript — звичайне посилання на /koshyk,
 * з JavaScript — відкриває шторку з кошиком.
 */
export function CartButton({ locale, labels, hrefs }: Props) {
  const cart = useCart();
  const count = cart.ready ? cart.count : 0;

  return (
    <>
      <a
        href={hrefs.cart}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          cart.openSheet();
        }}
        aria-label={count > 0 ? format(labels.cartCount, { count }) : labels.cartLabel}
        aria-haspopup="dialog"
        className="relative inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-fg/5"
      >
        <Icon name="cart" />
        {count > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-1 right-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.6875rem] font-bold text-on-primary tabular"
          >
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </a>
      <Sheet open={cart.sheetOpen} onClose={cart.closeSheet} title={labels.title} closeLabel={labels.close}>
        <CartView
          locale={locale}
          labels={labels}
          hrefs={{
            checkout: hrefs.checkout,
            catalog: hrefs.catalog,
            product: (slug) => `${hrefs.productBase}/${slug}`,
          }}
          onNavigate={cart.closeSheet}
        />
      </Sheet>
    </>
  );
}
