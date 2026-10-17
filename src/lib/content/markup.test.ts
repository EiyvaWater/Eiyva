import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInline, parseMarkup, plainText, safeHref } from "./markup.ts";

test("заголовки, абзаци, списки", () => {
  const blocks = parseMarkup(
    "## Про нас\nПерший рядок\nдругий\n\n- один\n- два\n\n1. перший\n2. другий\n### Кінець",
  );
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["h2", "p", "ul", "ol", "h3"],
  );
  const p = blocks[1];
  assert.ok(p.type === "p");
  assert.deepEqual(p.children, [
    { type: "text", text: "Перший рядок" },
    { type: "br" },
    { type: "text", text: "другий" },
  ]);
  const ul = blocks[2];
  assert.ok(ul.type === "ul");
  assert.equal(ul.items.length, 2);
});

test("список одразу після абзацу і зміна типу списку розділяють блоки", () => {
  const types = parseMarkup("Текст\n- пункт\n1. номер").map((b) => b.type);
  assert.deepEqual(types, ["p", "ul", "ol"]);
});

test("жирний і посилання", () => {
  assert.deepEqual(parseInline("Ціна **від 180 грн** — [каталог](/katalog)"), [
    { type: "text", text: "Ціна " },
    { type: "strong", children: [{ type: "text", text: "від 180 грн" }] },
    { type: "text", text: " — " },
    { type: "link", href: "/katalog", external: false, children: [{ type: "text", text: "каталог" }] },
  ]);
});

test("небезпечні адреси стають звичайним текстом", () => {
  for (const href of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>",
    "//evil.example",
    "/\\evil.example",
    "vbscript:x",
    "#a b",
  ]) {
    assert.equal(safeHref(href), null, href);
  }
  assert.deepEqual(parseInline("[натисни](javascript:void)"), [{ type: "text", text: "натисни" }]);
  assert.ok(!parseInline("[x](javascript:alert(1))").some((n) => n.type === "link"));
});

test("дозволені адреси", () => {
  assert.deepEqual(safeHref("https://t.me/eiyva"), { href: "https://t.me/eiyva", external: true });
  assert.deepEqual(safeHref("/pro-nas#documents"), { href: "/pro-nas#documents", external: false });
  assert.deepEqual(safeHref("tel:+380 44 000-00-00"), null); // пробіли в адресі — ні
  assert.deepEqual(safeHref("tel:+380440000000"), { href: "tel:+380440000000", external: false });
  assert.deepEqual(safeHref("mailto:info@eiyva.ua"), { href: "mailto:info@eiyva.ua", external: false });
});

test("HTML лишається текстом", () => {
  const [p] = parseMarkup("<script>alert(1)</script> <b>x</b>");
  assert.ok(p.type === "p");
  assert.deepEqual(p.children, [{ type: "text", text: "<script>alert(1)</script> <b>x</b>" }]);
});

test("plainText — без розмітки й з обрізанням по слову", () => {
  assert.equal(
    plainText("## Заголовок\n**Жирний** [лінк](/a)\n- раз\n- два"),
    "Заголовок Жирний лінк раз; два",
  );
  const long = plainText("слово ".repeat(100), 30);
  assert.ok(long.length <= 30 && long.endsWith("…"));
});
