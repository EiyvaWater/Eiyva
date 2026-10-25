import type { L10n, ProductArtKind } from "./types";

/**
 * Варіанти одного товару (зараз — колір). Кожен варіант — окремий товар у базі зі своїм SKU,
 * тож кошик, ціна, залишок і замовлення працюють як завжди, а в замовленні видно колір (він у назві).
 * У каталозі показується лише перший варіант групи — з перемикачем кольору.
 */
export type Variant = { sku: string; label: L10n; swatch: string; art: ProductArtKind };
export type VariantGroup = { name: L10n; options: Variant[] };

export const VARIANT_GROUPS: VariantGroup[] = [
  {
    name: { uk: "Помпа електрична CLOVER K7", ru: "Помпа электрическая CLOVER K7" },
    options: [
      { sku: "CLOVER-K7", label: { uk: "Біла", ru: "Белая" }, swatch: "#ffffff", art: "pumpElectric" },
      {
        sku: "CLOVER-K7-BLACK",
        label: { uk: "Чорна", ru: "Чёрная" },
        swatch: "#2b3540",
        art: "pumpElectricBlack",
      },
    ],
  },
];

export function variantGroupOf(sku: string): VariantGroup | undefined {
  return VARIANT_GROUPS.find((g) => g.options.some((o) => o.sku === sku));
}

/** Не перший варіант групи — у списках каталогу не показуємо окремою карткою. */
export function isSecondaryVariant(sku: string): boolean {
  const group = variantGroupOf(sku);
  return !!group && group.options[0].sku !== sku;
}
