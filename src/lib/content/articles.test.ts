import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ARTICLES } from "./articles.ts";
import { parseMarkup } from "./markup.ts";
import { articleSchema } from "./schema.ts";

const FORBIDDEN =
  /корисн|полезн|здоров|лікув|лечеб|імунітет|иммунитет|найкращ|лучш(?:ая|ую|ей|ий|ие)|найчист|смачн|вкусн|артезіан|артезиан|жива вода|живая вода/i;

test("стартові статті проходять ту саму перевірку, що й форма в адмінці", () => {
  for (const a of DEFAULT_ARTICLES) {
    const parsed = articleSchema.safeParse({ ...a, published: true });
    assert.ok(parsed.success, `${a.slug}: ${JSON.stringify(parsed.error?.issues)}`);
  }
});

test("slug-и унікальні, внутрішні посилання на статті ведуть на існуючі", () => {
  const slugs = new Set(DEFAULT_ARTICLES.map((a) => a.slug));
  assert.equal(slugs.size, DEFAULT_ARTICLES.length);
  for (const a of DEFAULT_ARTICLES) {
    for (const m of `${a.bodyUk}\n${a.bodyRu}`.matchAll(/\]\(\/blog\/([a-z0-9-]+)\)/g)) {
      assert.ok(slugs.has(m[1]), `${a.slug} → /blog/${m[1]}`);
    }
  }
});

test("у статтях немає тверджень про користь, лікування, смак чи «найкращу» воду", () => {
  for (const a of DEFAULT_ARTICLES) {
    // «не є оцінкою корисності» — пояснення, а не твердження; прибираємо цю фразу перед перевіркою
    const text = [a.titleUk, a.titleRu, a.excerptUk, a.excerptRu, a.bodyUk, a.bodyRu]
      .join("\n")
      .replace(/оцінкою «корисності»|оценкой «полезности»/g, "");
    const hit = text.match(FORBIDDEN);
    assert.equal(hit, null, `${a.slug}: «${hit?.[0]}»`);
  }
});

test("кожна стаття має розділи (заголовки ##) для змісту", () => {
  for (const a of DEFAULT_ARTICLES) {
    for (const body of [a.bodyUk, a.bodyRu]) {
      assert.ok(parseMarkup(body).filter((b) => b.type === "h2").length >= 3, a.slug);
    }
  }
});
