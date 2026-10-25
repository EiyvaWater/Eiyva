import type { Metadata } from "next";
import { getDictionary } from "@/i18n/dictionary";
import { format } from "@/i18n/config";
import { getCategories, getPricingSettings, getProducts, getSameDayRule } from "@/lib/catalog";
import { deliveryTexts } from "@/lib/delivery-text";
import { isSecondaryVariant } from "@/lib/catalog/variants";
import { formatMoney } from "@/lib/format";
import { localizePath, routes } from "@/lib/routes";
import { seoMetadata } from "@/lib/seo";
import { Icon } from "@/components/ui/icon";
import { ExchangeCard, FeaturedProductCard, ProductCard } from "@/components/catalog/product-card";
import { CatalogScrollMemory } from "@/components/catalog/catalog-scroll";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return seoMetadata(locale, routes.catalog, {
    title: t.catalog.metaTitle,
    description: t.catalog.metaDescription,
  });
}

export default async function CatalogPage() {
  const { locale, t } = await getDictionary();
  const [categories, products, pricingSettings, sameDay] = await Promise.all([
    getCategories(),
    getProducts(),
    getPricingSettings(),
    getSameDayRule(),
  ]);
  const delivery = deliveryTexts(t.delivery, sameDay);
  const catalogT = { ...t.catalog, featuredPoints: t.catalog.featuredPoints.map((p) => format(p, delivery)) };
  const productHref = (slug: string) => localizePath(locale, `${routes.catalog}/${slug}`);
  const variantNames = Object.fromEntries(products.map((p) => [p.sku, p.name[locale]]));

  return (
    <div className="container-page pt-8 pb-20 lg:pt-14 lg:pb-28">
      <CatalogScrollMemory />
      <h1 className="text-h1">{t.catalog.title}</h1>
      <p className="mt-3 max-w-2xl text-lg text-fg-muted">{t.catalog.intro}</p>
      <p className="mt-4 flex items-center gap-2 text-[0.9375rem] text-fg-muted" data-placeholder="">
        <Icon name="truck" className="size-5 text-link" />
        {format(t.catalog.deliveryNote, { amount: formatMoney(pricingSettings.freeDeliveryFromKop, locale) })}
      </p>

      {/* Швидкий перехід до категорії */}
      <nav aria-label={t.catalog.title} className="-mx-4 mt-8 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="flex gap-2">
          {categories.map((c) => (
            <li key={c.slug}>
              <a
                href={`#${c.slug}`}
                className="inline-flex h-11 items-center rounded-full bg-surface px-5 font-medium whitespace-nowrap ring-1 ring-line ring-inset transition-colors hover:bg-surface-2"
              >
                {c.name[locale]}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {categories.map((category) => {
        // варіанти кольору — однією карткою з перемикачем
        const items = products.filter((p) => p.category === category.slug && !isSecondaryVariant(p.sku));
        if (items.length === 0) return null;
        return (
          <section
            key={category.slug}
            id={category.slug}
            aria-labelledby={`${category.slug}-title`}
            className="mt-14 scroll-mt-24"
          >
            <h2 id={`${category.slug}-title`} className="text-h2">
              {category.name[locale]}
            </h2>
            <p className="mt-2 max-w-2xl text-fg-muted">{category.description[locale]}</p>
            {category.slug === "voda-19" && items.length === 1 ? (
              // Вода 19 л — широка картка + пояснення обміну бутлів; інші розділи — звичайна сітка
              <div className="mt-6 grid gap-4 lg:grid-cols-3 lg:gap-6">
                <div className="lg:col-span-2">
                  <FeaturedProductCard
                    product={items[0]}
                    href={productHref(items[0].slug)}
                    locale={locale}
                    t={catalogT}
                  />
                </div>
                <ExchangeCard t={t.catalog} />
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
                {items.map((product) => (
                  <ProductCard
                    key={product.sku}
                    product={product}
                    href={productHref(product.slug)}
                    locale={locale}
                    t={t.catalog}
                    variantNames={variantNames}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
