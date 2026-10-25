import { test } from "node:test";
import assert from "node:assert/strict";
import { products } from "./data.ts";
import { isSecondaryVariant, VARIANT_GROUPS, variantGroupOf } from "./variants.ts";

test("кожен варіант кольору — існуючий товар каталогу з однаковою ціною в групі", () => {
  for (const group of VARIANT_GROUPS) {
    const items = group.options.map((o) => products.find((p) => p.sku === o.sku));
    items.forEach((p, i) => assert.ok(p, `немає товару ${group.options[i].sku}`));
    assert.equal(new Set(items.map((p) => p!.priceKop)).size, 1, "ціни варіантів різні");
    assert.equal(new Set(items.map((p) => p!.category)).size, 1, "варіанти в різних розділах");
  }
});

test("у каталозі лише перший варіант групи", () => {
  assert.equal(isSecondaryVariant("CLOVER-K7"), false);
  assert.equal(isSecondaryVariant("CLOVER-K7-BLACK"), true);
  assert.equal(isSecondaryVariant("CLOVER-M4"), false);
  assert.equal(variantGroupOf("CLOVER-K7-BLACK")?.options.length, 2);
});
