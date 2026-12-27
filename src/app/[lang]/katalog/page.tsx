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
import { FeaturedProductCard, ProductCard } from "@/components/catalog/product-card";
import { CatalogScrollMemory } from "@/components/catalog/catalog-scroll";
import { ProductShowcase, type ShowcaseItem } from "@/components/catalog/showcase/product-showcase";
import { SHOWCASE } from "@/components/catalog/showcase/showcase-media";
import { PromoCards } from "@/components/promo/promo-cards";
import { WaterFeature } from "@/components/catalog/showcase/water-feature";
import { VARIANT_GROUPS } from "@/lib/catalog/variants";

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

  // вітрина: усі товари зі студійним фото (варіанти кольору — одним товаром із перемикачем)
  const categoryName = Object.fromEntries(categories.map((c) => [c.slug, c.name[locale]]));
  // вода 19 л — окремо, головним товаром над вітриною; у вітрині — вода в малій тарі, помпи й кулери
  const water = products.find((p) => p.category === "voda-19" && !isSecondaryVariant(p.sku));
  const showcaseProducts = products.filter(
    (p) => SHOWCASE[p.sku] && !isSecondaryVariant(p.sku) && p.category !== "voda-19",
  );
  // У вітрині — до 4 характеристик, і насамперед ті, що ВІДРІЗНЯЮТЬ товар від сусідів у категорії
  // (охолодження, шафка, захист від дітей), а не повторювані (бренд, нагрів, тип установки).
  const specKey = (category: string, sp: { label: { uk: string }; value: { uk: string } }) =>
    `${category}|${sp.label.uk}|${sp.value.uk}`;
  const specCount = new Map<string, number>();
  for (const p of showcaseProducts)
    for (const sp of p.specs)
      specCount.set(specKey(p.category, sp), (specCount.get(specKey(p.category, sp)) ?? 0) + 1);
  const keySpecs = (p: (typeof showcaseProducts)[number]) =>
    [...p.specs]
      .sort(
        (x, y) => (specCount.get(specKey(p.category, x)) ?? 0) - (specCount.get(specKey(p.category, y)) ?? 0),
      )
      .slice(0, 4);
  const showcase: ShowcaseItem[] = showcaseProducts.map((p) => {
    const media = SHOWCASE[p.sku];
    const group = VARIANT_GROUPS.find((g) => g.options[0].sku === p.sku);
    return {
      sku: p.sku,
      href: productHref(p.slug),
      name: group ? group.name[locale] : p.name[locale],
      category: categoryName[p.category] ?? "",
      short: p.short[locale],
      price: formatMoney(p.priceKop, locale),
      unit: format(t.catalog.perUnit, { unit: p.unit[locale] }),
      note:
        p.depositKop > 0
          ? format(t.catalog.depositNote, { amount: formatMoney(p.depositKop, locale) })
          : undefined,
      specs: keySpecs(p).map((x) => ({ label: x.label[locale], value: x.value[locale] })),
      ...media,
      variants: group?.options
        .filter((o) => SHOWCASE[o.sku])
        .map((o) => ({ sku: o.sku, label: o.label[locale], swatch: o.swatch, ...SHOWCASE[o.sku] })),
    };
  });

  return (
    <div className="container-page pt-8 pb-20 lg:pt-14 lg:pb-28">
      <CatalogScrollMemory />
      <h1 className="text-h1">{t.catalog.title}</h1>
      <p className="mt-3 max-w-2xl text-lg text-fg-muted">{t.catalog.intro}</p>
      <p className="mt-4 flex items-center gap-2 text-[0.9375rem] text-fg-muted">
        <Icon name="truck" className="size-5 text-link" />
        {format(t.catalog.deliveryNote, { count: String(pricingSettings.freeDeliveryFromBottles) })}
      </p>

      {/* Швидкий перехід до категорії — закріплений під шапкою; без суцільної смуги-фону, щоб не перекривала текст */}
      <nav
        aria-label={t.catalog.title}
        className="sticky top-[68px] z-30 -mx-4 mt-6 overflow-x-auto px-4 py-2 [scrollbar-width:none] lg:top-[88px]"
      >
        <ul className="flex gap-2">
          {categories.map((c) => (
            <li key={c.slug}>
              <a
                href={`#${c.slug}`}
                className="inline-flex h-10 items-center rounded-full bg-surface/90 px-4 font-medium whitespace-nowrap shadow-[0_4px_14px_rgb(15_40_60/0.1)] ring-1 ring-line ring-inset backdrop-blur-md transition-colors hover:bg-surface-2"
              >
                {c.name[locale]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {water && <WaterFeature product={water} href={productHref(water.slug)} locale={locale} t={catalogT} />}
      <PromoCards only={["STARTER", "PACK"]} heading="h2" className="mt-6" />

      {showcase.length > 2 && (
        <ProductShowcase
          items={showcase}
          labels={{
            ...t.catalog.showcase,
            details: t.catalog.details,
            color: t.catalog.color,
            add: {
              add: t.catalog.add,
              addAria: t.catalog.addAria,
              quantity: t.catalog.quantity,
              decrease: t.catalog.decrease,
              increase: t.catalog.increase,
            },
          }}
        />
      )}

      {categories.map((category) => {
        // варіанти кольору — однією карткою з перемикачем
        const items = products.filter((p) => p.category === category.slug && !isSecondaryVariant(p.sku));
        if (items.length === 0) return null;
        // вода вже показана нагорі головним товаром (з поясненням обміну поруч із бутлем) — тут не повторюємо
        if (water && category.slug === "voda-19" && items.length === 1) return null;
        return (
          <section
            key={category.slug}
            id={category.slug}
            aria-labelledby={`${category.slug}-title`}
            className="mt-12 scroll-mt-40"
          >
            <h2 id={`${category.slug}-title`} className="text-h2">
              {category.name[locale]}
            </h2>
            <p className="mt-2 max-w-2xl text-fg-muted">{category.description[locale]}</p>
            {category.slug === "voda-19" && items.length === 1 ? (
              // Вода 19 л — широка картка + пояснення обміну бутлів; інші розділи — звичайна сітка
              <div className="mt-6 grid gap-4 lg:grid-cols-3 lg:gap-6">
                <div className="lg:col-span-3">
                  <FeaturedProductCard
                    product={items[0]}
                    href={productHref(items[0].slug)}
                    locale={locale}
                    t={catalogT}
                  />
                </div>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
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
