import Link from "next/link";
import type { Locale } from "@/i18n/config";
import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import type { Product } from "@/lib/catalog";
import { formatMoney } from "@/lib/format";
import { AddToCart } from "@/components/cart/add-to-cart";
import { ExchangeChoice } from "@/components/cart/exchange-choice";
import { Icon } from "@/components/ui/icon";
import { variantGroupOf } from "@/lib/catalog/variants";
import { ProductArt } from "./product-art";
import { COVERS, ProductCover } from "./product-covers";
import { VariantAddToCart, VariantArt, VariantProvider, VariantSwatches } from "./variant-picker";

type CardProps = {
  product: Product;
  href: string;
  locale: Locale;
  t: Messages["catalog"];
  /** Назви варіантів (sku → назва) — для товарів із вибором кольору */
  variantNames?: Record<string, string>;
};

const addLabels = (t: Messages["catalog"]) => ({
  add: t.add,
  addAria: t.addAria,
  quantity: t.quantity,
  decrease: t.decrease,
  increase: t.increase,
});

/**
 * Картка товару в каталозі. Уся картка — посилання на сторінку товару (розтягнуте посилання),
 * кнопка «Додати» — окремо, на всю ширину: і кнопка, і вибір кількості завжди вміщаються в картку.
 */
export function ProductCard({ product, href, locale, t, variantNames }: CardProps) {
  const group = variantGroupOf(product.sku);
  if (group && variantNames)
    return (
      <VariantProductCard product={product} href={href} locale={locale} t={t} variantNames={variantNames} />
    );
  const name = product.name[locale];
  return (
    <article className="group relative flex flex-col rounded-block bg-surface p-3 shadow-soft transition-shadow hover:shadow-lift sm:p-5">
      {COVERS[product.sku] ? (
        <div className="relative aspect-[4/3] w-full min-w-0 overflow-hidden rounded-card bg-surface-2">
          <ProductCover
            sku={product.sku}
            label={name}
            className="transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </div>
      ) : (
        <div className="flex aspect-[4/3] w-full min-w-0 items-center justify-center overflow-hidden rounded-card bg-gradient-to-b from-page to-surface-2 p-3 sm:p-4">
          <ProductArt
            kind={product.art}
            label={name}
            className="h-full w-auto max-w-full transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </div>
      )}
      <h3 className="mt-3 text-[0.9375rem] leading-snug font-semibold sm:mt-4 sm:text-lg">
        <Link
          href={href}
          className="after:absolute after:inset-0 after:rounded-block focus-visible:outline-none"
        >
          {name}
        </Link>
      </h3>
      <p className="mt-1 line-clamp-2 hidden text-[0.9375rem] text-fg-muted sm:block">
        {product.short[locale]}
      </p>
      <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-3 sm:pt-4">
        <span className="text-lg leading-none font-semibold tabular sm:text-[1.375rem]" data-placeholder="">
          {formatMoney(product.priceKop, locale)}
        </span>
        <span className="text-xs text-fg-muted sm:text-sm">
          {format(t.perUnit, { unit: product.unit[locale] })}
        </span>
      </p>
      {/* relative z-10 — кнопка над розтягнутим посиланням картки */}
      <div className="relative z-10 mt-3 sm:mt-4">
        <AddToCart sku={product.sku} name={name} labels={addLabels(t)} block />
      </div>
    </article>
  );
}

/** Картка товару з вибором кольору: ілюстрація й кнопка «Додати» — для обраного варіанта. */
function VariantProductCard({ product, href, locale, t, variantNames }: Required<CardProps>) {
  const group = variantGroupOf(product.sku)!;
  const name = group.name[locale];
  return (
    <VariantProvider initialSku={product.sku}>
      <article className="group relative flex flex-col rounded-block bg-surface p-3 shadow-soft transition-shadow hover:shadow-lift sm:p-5">
        {group.options.some((o) => COVERS[o.sku]) ? (
          <div className="relative aspect-[4/3] w-full min-w-0 overflow-hidden rounded-card bg-surface-2">
            <VariantArt
              group={group}
              label={name}
              cover
              className="transition-transform duration-500 group-hover:scale-[1.04]"
            />
          </div>
        ) : (
          <div className="flex aspect-[4/3] w-full min-w-0 items-center justify-center overflow-hidden rounded-card bg-gradient-to-b from-page to-surface-2 p-3 sm:p-4">
            <VariantArt
              group={group}
              label={name}
              className="h-full w-auto max-w-full transition-transform duration-300 group-hover:scale-[1.04]"
            />
          </div>
        )}
        <h3 className="mt-3 text-[0.9375rem] leading-snug font-semibold sm:mt-4 sm:text-lg">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:rounded-block focus-visible:outline-none"
          >
            {name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 hidden text-[0.9375rem] text-fg-muted sm:block">
          {product.short[locale]}
        </p>
        <VariantSwatches group={group} locale={locale} legend={t.color} className="relative z-10 mt-3" />
        <p className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-3 sm:pt-4">
          <span className="text-lg leading-none font-semibold tabular sm:text-[1.375rem]">
            {formatMoney(product.priceKop, locale)}
          </span>
          <span className="text-xs text-fg-muted sm:text-sm">
            {format(t.perUnit, { unit: product.unit[locale] })}
          </span>
        </p>
        <div className="relative z-10 mt-3 sm:mt-4">
          <VariantAddToCart names={variantNames} labels={addLabels(t)} block />
        </div>
      </article>
    </VariantProvider>
  );
}

/** Головний товар категорії (бутель 19 л) — широка картка з перевагами, щоб категорія з одним товаром не виглядала порожньою. */
export function FeaturedProductCard({ product, href, locale, t }: CardProps) {
  const name = product.name[locale];
  return (
    <article className="group relative grid overflow-hidden rounded-block bg-surface shadow-soft transition-shadow hover:shadow-lift sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="relative flex h-60 items-center justify-center bg-gradient-to-b from-page to-surface-2 p-6 sm:h-auto sm:min-h-80">
        <span className="absolute top-4 left-4 inline-flex h-7 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-semibold text-on-primary">
          <Icon name="drop" className="size-3.5" strokeWidth={2} />
          {t.featuredBadge}
        </span>
        <ProductArt
          kind={product.art}
          label={name}
          className="h-full max-h-72 w-auto max-w-full transition-transform duration-300 group-hover:scale-[1.04]"
        />
      </div>
      <div className="flex flex-col p-5 sm:p-7 lg:p-8">
        <h3 className="text-h3">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:rounded-block focus-visible:outline-none"
          >
            {name}
          </Link>
        </h3>
        <p className="mt-2 text-fg-muted">{product.description[locale]}</p>
        <ul className="mt-5 grid gap-2.5 text-[0.9375rem]">
          {t.featuredPoints.map((point) => (
            <li key={point} className="flex items-center gap-2.5">
              <Icon name="check" className="size-5 shrink-0 text-accent" strokeWidth={2} />
              {point}
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-6">
          <p className="flex items-baseline gap-2">
            <span
              className="text-[2rem] leading-none font-semibold tracking-[-0.02em] tabular"
              data-placeholder=""
            >
              {formatMoney(product.priceKop, locale)}
            </span>
            <span className="text-fg-muted">{format(t.perUnit, { unit: product.unit[locale] })}</span>
          </p>
          {product.depositKop > 0 ? (
            <ExchangeChoice
              sku={product.sku}
              depositKop={product.depositKop}
              locale={locale}
              labels={t}
              className="relative z-10 mt-5"
            />
          ) : null}
          <div className="relative z-10 mt-5 sm:max-w-xs">
            <AddToCart sku={product.sku} name={name} labels={addLabels(t)} block size="lg" />
          </div>
        </div>
      </div>
    </article>
  );
}

/** Пояснення обміну бутлів поруч із головним товаром. */
export function ExchangeCard({ t }: { t: Messages["catalog"] }) {
  return (
    <aside className="flex flex-col rounded-block bg-gradient-to-br from-deep-800 to-deep-950 p-6 text-ice-0 lg:p-8">
      <span className="flex size-12 items-center justify-center rounded-full bg-white/10">
        <Icon name="repeat" className="size-6" />
      </span>
      <h3 className="mt-5 text-h3">{t.exchangeTitle}</h3>
      <ol className="mt-5 grid gap-4">
        {t.exchangeSteps.map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ice-0 text-sm font-semibold text-deep-900 tabular">
              {i + 1}
            </span>
            <span className="text-ice-100/90">{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-auto pt-6 text-sm text-ice-100/70">{t.exchangeNote}</p>
    </aside>
  );
}
