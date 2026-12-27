import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDictionary } from "@/i18n/dictionary";
import { format } from "@/i18n/config";
import { getCategories, getPricingSettings, getProduct, getProductBySku, getProducts } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { alternatesFor } from "@/lib/seo";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/badge";
import { ProductMedia } from "@/components/catalog/product-media";
import { ProductBuyBox } from "@/components/cart/add-to-cart";
import { CoolerGuide } from "@/components/catalog/cooler-guide";
import { BackToCatalogLink } from "@/components/catalog/catalog-scroll";
import { variantGroupOf } from "@/lib/catalog/variants";
import {
  VariantMedia,
  VariantBuyBox,
  VariantProvider,
  VariantSwatches,
} from "@/components/catalog/variant-picker";

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/katalog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  const { locale, t } = await getDictionary();
  // варіант кольору: одна сторінка для пошуковиків — основного варіанта
  const group = variantGroupOf(product.sku);
  const main = group ? await getProductBySku(group.options[0].sku) : undefined;
  return {
    title: group ? group.name[locale] : product.name[locale],
    description: format(t.catalog.productDescription, {
      name: product.name[locale],
      short: product.short[locale],
    }),
    alternates: alternatesFor(locale, `${routes.catalog}/${(main ?? product).slug}`),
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
  const [categories, pricingSettings, products] = await Promise.all([
    getCategories(),
    getPricingSettings(),
    getProducts(),
  ]);
  const category = categories.find((c) => c.slug === product.category);
  // товар із вибором кольору: назва без кольору, перемикач, кнопка — для обраного варіанта
  const group = variantGroupOf(product.sku);
  const name = group ? group.name[locale] : product.name[locale];
  const variantNames = Object.fromEntries(products.map((p) => [p.sku, p.name[locale]]));
  const catalogHref = localizePath(locale, routes.catalog);

  return (
    <div className="container-page pt-6 pb-20 lg:pt-10 lg:pb-28">
      <nav aria-label="breadcrumb" className="text-sm text-fg-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <BackToCatalogLink
              href={catalogHref}
              className="-my-3 inline-flex min-h-11 items-center gap-1 hover:text-link"
            >
              <Icon name="chevronLeft" className="size-4" />
              {t.catalog.back}
            </BackToCatalogLink>
          </li>
          {category ? (
            <li className="flex items-center before:mr-1.5 before:content-['/']">
              <Link
                href={`${catalogHref}#${category.slug}`}
                className="-my-3 inline-flex min-h-11 items-center hover:text-link"
              >
                {category.name[locale]}
              </Link>
            </li>
          ) : null}
        </ol>
      </nav>

      <MaybeVariants sku={group ? product.sku : null}>
        <div className="mt-6 grid gap-8 md:grid-cols-2 md:items-start lg:gap-16">
          {/* фото товару (якщо є) або ілюстрація; квадрат, на широкому екрані «прилипає» при прокрутці */}
          {group ? (
            <VariantMedia group={group} label={name} className="aspect-square" />
          ) : (
            <ProductMedia
              sku={product.sku}
              art={product.art}
              label={name}
              priority
              className="aspect-square"
            />
          )}

          <div>
            <h1 className="text-h2">{name}</h1>
            <p className="mt-3 text-lg text-fg-muted">{product.description[locale]}</p>

            <p className="mt-6 flex items-baseline gap-2">
              <span className="text-[2rem] leading-none font-semibold tracking-[-0.02em] tabular">
                {formatMoney(product.priceKop, locale)}
              </span>
              <span className="text-fg-muted">
                {format(t.catalog.perUnit, { unit: product.unit[locale] })}
              </span>
            </p>

            {group ? (
              <VariantSwatches group={group} locale={locale} legend={t.catalog.color} className="mt-6" />
            ) : null}

            <div className="mt-2 border-t border-line pt-2">
              {group ? (
                <VariantBuyBox
                  names={variantNames}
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
              ) : (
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
              )}
            </div>

            <p className="mt-6 flex items-center gap-2 text-[0.9375rem] text-fg-muted">
              <Icon name="truck" className="size-5 text-link" />
              {format(t.catalog.deliveryNote, { count: String(pricingSettings.freeDeliveryFromBottles) })}
            </p>
            {product.category === "pompy-i-kulery" ? (
              <p className="mt-2 flex items-center gap-2 text-[0.9375rem] text-fg-muted">
                <Icon name="shield" className="size-5 text-link" />
                {t.catalog.warrantyNote}
              </p>
            ) : null}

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

            {product.art.startsWith("cooler") ? (
              <CoolerGuide t={t.catalog.coolerGuide} className="mt-8" />
            ) : null}
          </div>
        </div>
      </MaybeVariants>
    </div>
  );
}

/** Обгортка з вибором варіанта лише для товарів, що мають варіанти. */
function MaybeVariants({ sku, children }: { sku: string | null; children: React.ReactNode }) {
  return sku ? <VariantProvider initialSku={sku}>{children}</VariantProvider> : <>{children}</>;
}
