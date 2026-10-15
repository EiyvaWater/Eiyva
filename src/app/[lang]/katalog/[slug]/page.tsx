import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n/dictionary";
import { format } from "@/i18n/config";
import { getCategories, getPricingSettings, getProduct, getProducts } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/badge";
import { ProductArt } from "@/components/catalog/product-art";
import { ProductBuyBox } from "@/components/cart/add-to-cart";

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/katalog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  const { locale } = await getDictionary();
  return {
    title: product.name[locale],
    description: product.short[locale],
    alternates: alternatesFor(locale, `${routes.catalog}/${product.slug}`),
  };
}

/**
 * Адреса товару (slug) відома лише з URL, тож сторінка віддає миттєвий каркас (Suspense),
 * а вміст підставляється одразу після — так перехід з каталогу не «зависає».
 */
export default function ProductPage({ params }: PageProps<"/[lang]/katalog/[slug]">) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetails params={params} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-page pt-6 pb-20 lg:pt-10 lg:pb-28">
      <Skeleton className="h-5 w-40" />
      <div className="mt-6 grid gap-8 md:grid-cols-2 lg:gap-16">
        <Skeleton className="aspect-[4/3] rounded-block md:aspect-square" />
        <div className="grid content-start gap-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-20" />
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-14" />
        </div>
      </div>
    </div>
  );
}

async function ProductDetails({ params }: { params: PageProps<"/[lang]/katalog/[slug]">["params"] }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const { locale, t } = await getDictionary();
  const [categories, pricingSettings] = await Promise.all([getCategories(), getPricingSettings()]);
  const category = categories.find((c) => c.slug === product.category);
  const name = product.name[locale];
  const catalogHref = localizePath(locale, routes.catalog);

  return (
    <div className="container-page pt-6 pb-20 lg:pt-10 lg:pb-28">
      <nav aria-label="breadcrumb" className="text-sm text-fg-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href={catalogHref} className="inline-flex items-center gap-1 hover:text-link">
              <Icon name="chevronLeft" className="size-4" />
              {t.catalog.back}
            </Link>
          </li>
          {category ? (
            <li className="before:mr-1.5 before:content-['/']">
              <Link href={`${catalogHref}#${category.slug}`} className="hover:text-link">
                {category.name[locale]}
              </Link>
            </li>
          ) : null}
        </ol>
      </nav>

      <div className="mt-6 grid gap-8 md:grid-cols-2 md:items-start lg:gap-16">
        <div className="flex aspect-[4/3] items-center justify-center rounded-block bg-gradient-to-b from-surface to-surface-2 p-8 md:sticky md:aspect-square md:p-10 md:top-24">
          <ProductArt kind={product.art} label={name} className="h-full w-auto" />
        </div>

        <div>
          <h1 className="text-h2">{name}</h1>
          <p className="mt-3 text-lg text-fg-muted">{product.description[locale]}</p>

          <p className="mt-6 flex items-baseline gap-2">
            <span
              className="text-[2rem] leading-none font-semibold tracking-[-0.02em] tabular"
              data-placeholder=""
            >
              {formatMoney(product.priceKop, locale)}
            </span>
            <span className="text-fg-muted">{format(t.catalog.perUnit, { unit: product.unit[locale] })}</span>
          </p>

          <div className="mt-2 border-t border-line pt-2">
            <ProductBuyBox
              sku={product.sku}
              name={name}
              checkoutHref={localizePath(locale, routes.checkout)}
              exchange={
                product.depositKop > 0
                  ? {
                      depositKop: product.depositKop,
                      locale,
                      labels: t.catalog,
                    }
                  : undefined
              }
              labels={{
                add: t.catalog.add,
                addAria: t.catalog.addAria,
                addToCart: t.catalog.addToCart,
                buyNow: t.catalog.buyNow,
                viewCart: t.cart.viewCart,
                inCart: t.catalog.inCart,
                quantity: t.catalog.quantity,
                decrease: t.catalog.decrease,
                increase: t.catalog.increase,
              }}
            />
          </div>

          <p className="mt-6 flex items-center gap-2 text-[0.9375rem] text-fg-muted" data-placeholder="">
            <Icon name="truck" className="size-5 text-link" />
            {format(t.catalog.deliveryNote, {
              amount: formatMoney(pricingSettings.freeDeliveryFromKop, locale),
            })}
          </p>

          {product.specs.length > 0 ? (
            <section aria-labelledby="specs-title" className="mt-10">
              <h2 id="specs-title" className="text-lg font-semibold">
                {t.catalog.specsTitle}
              </h2>
              <dl
                className="mt-3 divide-y divide-line rounded-card bg-surface px-5 shadow-soft"
                data-placeholder=""
              >
                {product.specs.map((spec) => (
                  <div key={spec.label.uk} className="flex justify-between gap-4 py-3 text-[0.9375rem]">
                    <dt className="text-fg-muted">{spec.label[locale]}</dt>
                    <dd className="text-right font-medium">{spec.value[locale]}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
