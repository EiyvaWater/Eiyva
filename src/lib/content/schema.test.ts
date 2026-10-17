import { test } from "node:test";
import assert from "node:assert/strict";
import {
  announcementSchema,
  articleSchema,
  contentErrors,
  detectDocumentType,
  promotionSchema,
  safeFileName,
  slugify,
} from "./schema.ts";

const article = {
  slug: "yak-obraty-vodu",
  titleUk: "Як обрати воду",
  titleRu: "Как выбрать воду",
  excerptUk: "",
  excerptRu: "",
  bodyUk: "Текст\r\nдругий рядок",
  bodyRu: "",
  seoTitleUk: "",
  seoTitleRu: "",
  seoDescriptionUk: "",
  seoDescriptionRu: "",
  published: false,
};

test("стаття: нормалізація тексту, перевірка адреси", () => {
  const ok = articleSchema.parse(article);
  assert.equal(ok.bodyUk, "Текст\nдругий рядок");
  for (const slug of ["Як-обрати", "a b", "-abc", "abc-", "a--b", "ab"]) {
    const r = articleSchema.safeParse({ ...article, slug });
    assert.equal(r.success, false, slug);
    if (!r.success) assert.ok(contentErrors(r.error).slug);
  }
  assert.equal(articleSchema.parse({ ...article, slug: "  ABC-12 " }).slug, "abc-12");
});

test("стаття: SEO-заголовок не довший 70 символів", () => {
  const r = articleSchema.safeParse({ ...article, seoTitleUk: "x".repeat(71) });
  assert.equal(r.success, false);
});

test("акція: період і порожні дати", () => {
  const base = {
    titleUk: "Знижка",
    titleRu: "Скидка",
    textUk: "",
    textRu: "",
    badgeUk: "−10%",
    badgeRu: "−10%",
    startsOn: "",
    endsOn: "",
    isActive: true,
    sort: "0",
  };
  const ok = promotionSchema.parse(base);
  assert.equal(ok.startsOn, null);
  assert.equal(ok.sort, 0);
  const bad = promotionSchema.safeParse({ ...base, startsOn: "2026-11-10", endsOn: "2026-11-01" });
  assert.equal(bad.success, false);
  if (!bad.success) assert.ok(contentErrors(bad.error).endsOn);
  assert.equal(promotionSchema.safeParse({ ...base, startsOn: "10.11.2026" }).success, false);
});

test("оголошення: увімкнене потребує тексту, адреса — лише безпечна", () => {
  const base = { enabled: true, tone: "info", textUk: "Привіт", textRu: "Привет", href: "" } as const;
  assert.equal(announcementSchema.safeParse(base).success, true);
  assert.equal(announcementSchema.safeParse({ ...base, textRu: "" }).success, false);
  assert.equal(
    announcementSchema.safeParse({ ...base, enabled: false, textUk: "", textRu: "" }).success,
    true,
  );
  assert.equal(announcementSchema.safeParse({ ...base, href: "javascript:alert(1)" }).success, false);
  assert.equal(announcementSchema.safeParse({ ...base, href: "/aktsii" }).success, true);
});

test("slugify — транслітерація", () => {
  assert.equal(slugify("Як обрати воду для дому?"), "yak-obraty-vodu-dlia-domu");
  assert.equal(slugify("Щоденна норма води — 2 л"), "shchodenna-norma-vody-2-l");
  assert.equal(slugify("Об’єм і їжа"), "obiem-i-yizha");
  assert.equal(slugify("Яблуко й юшка, Ємність"), "yabluko-y-yushka-yemnist");
  assert.equal(slugify("Почему вода в офис"), "pochemu-voda-v-ofys");
  assert.equal(slugify("!!!"), "");
});

test("тип файлу — за вмістом", () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(detectDocumentType(new TextEncoder().encode("%PDF-1.7 ...")), "application/pdf");
  assert.equal(detectDocumentType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(detectDocumentType(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(detectDocumentType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(detectDocumentType(new TextEncoder().encode("<html><script>")), null);
  assert.equal(detectDocumentType(new TextEncoder().encode("<svg onload=alert(1)>")), null);
  assert.equal(detectDocumentType(new Uint8Array()), null);
});

test("безпечна назва файлу", () => {
  assert.equal(
    safeFileName("Протокол досліджень 2026.PDF", "application/pdf"),
    "protokol-doslidzhen-2026.pdf",
  );
  assert.equal(safeFileName("../../etc/passwd", "image/png"), "etc-passwd.png");
  assert.equal(safeFileName("скан.exe.jpg", "image/jpeg"), "skan-exe.jpg");
  assert.equal(safeFileName("###", "application/pdf"), "document.pdf");
});
