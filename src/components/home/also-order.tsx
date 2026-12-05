import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import type { Product } from "@/lib/catalog/types";
import { ProductCard } from "@/components/catalog/product-card";
import { Kicker } from "@/components/landing/landing";

/**
 * «Також замовляють» — замість загальних слів «Чому Ейва»: те, що реально беруть разом із бутлем
 * (вода в малій тарі: пляшки й упаковки). Ті самі картки, що й у каталозі, з кнопкою «Додати».
 */
export function AlsoOrder({
  t,
  catalogT,
  products,
  locale,
  productHref,
  catalogHref,
  variantNames,
}: {
  t: Messages["landing"];
  catalogT: Messages["catalog"];
  products: Product[];
  locale: Locale;
  productHref: (slug: string) => string;
  catalogHref: string;
  variantNames: Record<string, string>;
}) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby="also-title" className="py-14 lg:py-20">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <Kicker>{t.alsoKicker}</Kicker>
            <h2 id="also-title" className="mt-3 text-h2">
              {t.alsoTitle}
            </h2>
          </div>
          <Link
            href={catalogHref}
            className="inline-flex min-h-11 items-center font-semibold text-link hover:underline"
          >
            {t.alsoLink} →
          </Link>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 lg:gap-5 [&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
          {products.map((p) => (
            <ProductCard
              key={p.sku}
              product={p}
              href={productHref(p.slug)}
              locale={locale}
              t={catalogT}
              variantNames={variantNames}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
