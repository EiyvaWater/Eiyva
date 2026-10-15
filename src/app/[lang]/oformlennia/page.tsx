import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { Checkout } from "@/components/cart/checkout-form";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    title: t.checkout.metaTitle,
    alternates: alternatesFor(locale, routes.checkout),
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage() {
  const { locale, t } = await getDictionary();
  const to = (path: string) => localizePath(locale, path);

  return (
    <div className="container-page pt-8 pb-24 lg:pt-14 lg:pb-28">
      <h1 className="text-h1">{t.checkout.title}</h1>
      <div className="mt-8">
        <Checkout
          locale={locale}
          labels={{
            ...t.checkout,
            sum: {
              deposit: t.cart.deposit,
              delivery: t.cart.delivery,
              free: t.cart.free,
              total: t.cart.total,
            },
          }}
          emptyLabels={{ empty: t.cart.empty, emptyText: t.cart.emptyText, toCatalog: t.cart.toCatalog }}
          hrefs={{
            home: to(routes.home),
            catalog: to(routes.catalog),
            terms: to(routes.terms),
            privacy: to(routes.privacy),
          }}
        />
      </div>
    </div>
  );
}
