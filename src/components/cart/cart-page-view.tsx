"use client";

import type { Locale } from "@/i18n/config";
import { CartView, type CartViewLabels } from "./cart-view";

/** Обгортка для сторінки /koshyk: функцію побудови адреси не можна передати з серверного компонента. */
export function CartPageView({
  locale,
  labels,
  hrefs,
}: {
  locale: Locale;
  labels: CartViewLabels;
  hrefs: { checkout: string; catalog: string; productBase: string };
}) {
  return (
    <CartView
      variant="full"
      locale={locale}
      labels={labels}
      hrefs={{
        checkout: hrefs.checkout,
        catalog: hrefs.catalog,
        product: (slug) => `${hrefs.productBase}/${slug}`,
      }}
    />
  );
}
