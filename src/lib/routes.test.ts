import { test } from "node:test";
import assert from "node:assert/strict";
import { localizePath, splitLocale } from "./routes.ts";

test("splitLocale знімає префікс мови, зокрема мови за замовчуванням", () => {
  assert.deepEqual(splitLocale("/ru/katalog"), { locale: "ru", path: "/katalog" });
  assert.deepEqual(splitLocale("/katalog"), { locale: "uk", path: "/katalog" });
  assert.deepEqual(splitLocale("/"), { locale: "uk", path: "/" });
  // внутрішня адреса після rewrite на Vercel
  assert.deepEqual(splitLocale("/uk"), { locale: "uk", path: "/" });
  assert.deepEqual(splitLocale("/uk/blog/test"), { locale: "uk", path: "/blog/test" });
});

test("перемикач мови не будує адресу /ru/uk", () => {
  assert.equal(localizePath("ru", splitLocale("/uk").path), "/ru");
  assert.equal(localizePath("uk", splitLocale("/ru").path), "/");
  assert.equal(localizePath("ru", splitLocale("/uk/katalog").path), "/ru/katalog");
});
