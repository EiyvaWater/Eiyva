import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { CartPageView } from "@/components/cart/cart-page-view";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    title: t.cart.metaTitle,
    alternates: alternatesFor(locale, routes.cart),
    robots: { index: false, follow: true },
  };
}

export default async function CartPage() {
  const { locale, t } = await getDictionary();
  const to = (path: string) => localizePath(locale, path);

  return (
    <div className="container-page pt-8 pb-20 lg:pt-14 lg:pb-28">
      <h1 className="text-h1">{t.cart.title}</h1>
      <div className="mt-8">
        <CartPageView
          locale={locale}
          labels={{ ...t.cart, decrease: t.catalog.decrease, increase: t.catalog.increase }}
          hrefs={{
            checkout: to(routes.checkout),
            catalog: to(routes.catalog),
            productBase: to(routes.catalog),
          }}
        />
      </div>
    </div>
  );
}
