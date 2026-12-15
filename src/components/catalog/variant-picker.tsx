"use client";

import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { VariantGroup } from "@/lib/catalog/variants";
import { cn } from "@/lib/cn";
import { AddToCart, ProductBuyBox } from "@/components/cart/add-to-cart";
import { ProductArt } from "./product-art";
import { COVERS, ProductCover } from "./product-covers";
import { ProductMedia } from "./product-media";

/**
 * Вибір варіанта товару (кольору). Обраний варіант — окремий SKU: його й додаємо в кошик,
 * а ілюстрація змінюється під колір. Стан спільний для зображення, перемикача й кнопки — через контекст.
 */
const VariantContext = createContext<{ sku: string; setSku: (sku: string) => void } | null>(null);

export function VariantProvider({ initialSku, children }: { initialSku: string; children: ReactNode }) {
  const [sku, setSku] = useState(initialSku);
  return <VariantContext value={{ sku, setSku }}>{children}</VariantContext>;
}

export function useVariant() {
  const ctx = useContext(VariantContext);
  if (!ctx) throw new Error("useVariant поза VariantProvider");
  return ctx;
}

/** Ілюстрація обраного варіанта. */
export function VariantArt({
  group,
  label,
  className,
  cover = false,
}: {
  group: VariantGroup;
  label: string;
  className?: string;
  /** Обкладинка обраного варіанта на всю площу (картка каталогу), якщо вона є */
  cover?: boolean;
}) {
  const { sku } = useVariant();
  const option = group.options.find((o) => o.sku === sku) ?? group.options[0];
  if (cover && COVERS[option.sku])
    return <ProductCover sku={option.sku} label={label} className={className} />;
  return <ProductArt kind={option.art} label={label} className={className} />;
}

/** Фото (або ілюстрація) обраного варіанта — для сторінки товару. */
export function VariantMedia({
  group,
  label,
  className,
}: {
  group: VariantGroup;
  label: string;
  className?: string;
}) {
  const { sku } = useVariant();
  const option = group.options.find((o) => o.sku === sku) ?? group.options[0];
  return <ProductMedia sku={option.sku} art={option.art} label={label} priority className={className} />;
}

/** Кружечки кольорів із підписом обраного. */
export function VariantSwatches({
  group,
  locale,
  legend,
  className,
}: {
  group: VariantGroup;
  locale: Locale;
  legend: string;
  className?: string;
}) {
  const { sku, setSku } = useVariant();
  const selected = group.options.find((o) => o.sku === sku) ?? group.options[0];
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="text-sm text-fg-muted">
        {legend}: <span className="font-medium text-fg">{selected.label[locale]}</span>
      </legend>
      <div className="mt-2 flex gap-2">
        {group.options.map((o) => (
          <label key={o.sku} className="relative cursor-pointer" title={o.label[locale]}>
            <input
              type="radio"
              name={`variant-${group.options[0].sku}`}
              value={o.sku}
              checked={o.sku === sku}
              onChange={() => setSku(o.sku)}
              className="peer sr-only"
            />
            <span className="sr-only">{o.label[locale]}</span>
            <span
              aria-hidden="true"
              style={{ backgroundColor: o.swatch }}
              className="block size-9 rounded-full ring-1 ring-line ring-inset transition-shadow peer-checked:ring-2 peer-checked:ring-primary peer-checked:ring-offset-2 peer-checked:ring-offset-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-turquoise-400"
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Кнопка «Додати» на картці каталогу — для обраного варіанта. */
export function VariantAddToCart({
  names,
  ...props
}: Omit<ComponentProps<typeof AddToCart>, "sku" | "name"> & { names: Record<string, string> }) {
  const { sku } = useVariant();
  return <AddToCart key={sku} sku={sku} name={names[sku] ?? ""} {...props} />;
}

/** Блок покупки на сторінці товару — для обраного варіанта. */
export function VariantBuyBox({
  names,
  ...props
}: Omit<ComponentProps<typeof ProductBuyBox>, "sku" | "name"> & { names: Record<string, string> }) {
  const { sku } = useVariant();
  return <ProductBuyBox key={sku} sku={sku} name={names[sku] ?? ""} {...props} />;
}
