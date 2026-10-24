import { expect, test } from "@playwright/test";
import { db } from "@/lib/db";

/**
 * Контент сайту: публікація статей, документи якості, захист бази й адмінки.
 * Тестові записи мають унікальні адреси (кеш сайту для них порожній) і прибираються після тестів.
 */

const RUN = Date.now().toString(36);
const PUBLISHED = `test-statia-${RUN}`;
const DRAFT = `test-chernetka-${RUN}`;
const PDF = new TextEncoder().encode("%PDF-1.4\n% тестовий файл\n");
let docId = "";
let hiddenDocId = "";

const article = (slug: string, status: "DRAFT" | "PUBLISHED") => ({
  slug,
  status,
  titleUk: `Тестова стаття ${slug}`,
  titleRu: `Тестовая статья ${slug}`,
  bodyUk: "## Розділ\nТекст з [посиланням](/katalog) і <script>alert(1)</script>",
  publishedAt: status === "PUBLISHED" ? new Date() : null,
});

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await db.article.createMany({ data: [article(PUBLISHED, "PUBLISHED"), article(DRAFT, "DRAFT")] });
  const doc = {
    titleUk: "Тест",
    titleRu: "Тест",
    mimeType: "application/pdf",
    size: PDF.byteLength,
    sha256: "0".repeat(64),
    data: PDF,
  };
  docId = (await db.document.create({ data: { ...doc, fileName: "test.pdf" } })).id;
  hiddenDocId = (await db.document.create({ data: { ...doc, fileName: "hidden.pdf", isPublished: false } }))
    .id;
});

test.afterAll(async () => {
  await db.article.deleteMany({ where: { slug: { in: [PUBLISHED, DRAFT] } } });
  await db.document.deleteMany({ where: { id: { in: [docId, hiddenDocId] } } });
});

test("опублікована стаття відкривається, текст — без HTML, посилання локалізоване", async ({ page }) => {
  await page.goto(`/ru/blog/${PUBLISHED}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Тестовая статья ${PUBLISHED}`);
  // російського тексту немає — показуємо український
  await expect(page.getByRole("heading", { name: "Розділ" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "посиланням" })).toHaveAttribute(
    "href",
    "/ru/katalog",
  );
  // <script> з тексту — просто текст, не тег
  await expect(page.getByRole("main")).toContainText("<script>alert(1)</script>");
  // єдині скрипти в <main> — структуровані дані для Google (JSON-LD), а не текст статті
  expect(await page.locator('main script:not([type="application/ld+json"])').count()).toBe(0);
});

test("чернетка на сайті не видна", async ({ request }) => {
  // сторінка статті віддає каркас одразу (Suspense), тож «не знайдено» приходить у потоці з кодом 200,
  // як і в товарів; пошуковикам — noindex
  const html = await (await request.get(`/blog/${DRAFT}`)).text();
  expect(html).not.toContain(`Тестова стаття ${DRAFT}`);
  expect(html).toContain("Сторінку не знайдено");
  expect(html).toMatch(/<meta name="robots" content="noindex/);
});

test("документ віддається з безпечними заголовками; прихований — ні", async ({ request }) => {
  const res = await request.get(`/api/documents/${docId}/test.pdf`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("application/pdf");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res.headers()["content-disposition"]).toContain("inline");
  expect(
    Buffer.from(await res.body())
      .subarray(0, 5)
      .toString(),
  ).toBe("%PDF-");

  expect((await request.get(`/api/documents/${hiddenDocId}/hidden.pdf`)).status()).toBe(404);
  expect((await request.get(`/api/documents/not-a-uuid/x.pdf`)).status()).toBe(404);
});

test("адмінка контенту закрита без входу", async ({ request }) => {
  // сторінки адмінки віддають каркас одразу (Suspense), тож перехід на вхід приходить у потоці
  // (meta refresh + інструкція для браузера), а не кодом 307; головне — даних сторінки у відповіді немає
  const page = await request.get("/admin/content/promotions", { maxRedirects: 0 });
  const html = await page.text();
  if (page.status() === 200) {
    expect(html).toContain("/admin/login");
    expect(html).not.toContain("Текст-заглушка");
    expect(html).not.toContain("/polityka-konfidentsiinosti");
  } else {
    expect(page.headers().location).toContain("/admin/login");
  }

  const upload = await request.post("/admin/content/documents/upload", {
    multipart: {
      file: { name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from(PDF) },
      titleUk: "x",
      titleRu: "x",
    },
  });
  expect(upload.status()).toBe(403);
  expect((await request.get(`/admin/content/documents/file/${hiddenDocId}`)).status()).toBe(403);
});

test("база відхиляє неправильні дані", async () => {
  // адреса статті — лише латиниця й дефіси
  await expect(db.article.create({ data: { ...article("Погана Адреса", "DRAFT") } })).rejects.toThrow();
  // опублікована стаття без дати
  await expect(
    db.article.create({ data: { ...article(`x-${RUN}`, "PUBLISHED"), publishedAt: null } }),
  ).rejects.toThrow();
  // невідома сторінка
  await expect(db.sitePage.create({ data: { key: "evil", titleUk: "x", titleRu: "x" } })).rejects.toThrow();
  // HTML-файл під виглядом документа
  const html = new TextEncoder().encode("<html>");
  await expect(
    db.document.create({
      data: {
        titleUk: "x",
        titleRu: "x",
        fileName: "x.html",
        mimeType: "text/html",
        size: html.byteLength,
        sha256: "0".repeat(64),
        data: html,
      },
    }),
  ).rejects.toThrow();
  // кінець акції раніше початку
  await expect(
    db.promotion.create({
      data: { titleUk: "x", titleRu: "x", startsOn: new Date("2099-02-10"), endsOn: new Date("2099-02-01") },
    }),
  ).rejects.toThrow();
});

test("історію цін не можна змінити чи видалити", async () => {
  const product = await db.product.findFirstOrThrow({ select: { id: true } });
  // кожна спроба — у транзакції, яка відкочується: тестовий запис в історії не лишається
  type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
  const attempt = (op: (tx: Tx, id: number) => Promise<unknown>) =>
    db.$transaction(async (tx) => {
      const entry = await tx.priceChange.create({
        data: { productId: product.id, field: "PRICE", oldKop: 100, newKop: 200 },
      });
      await op(tx, entry.id);
      throw new Error("rollback");
    });
  await expect(
    attempt((tx, id) => tx.priceChange.update({ where: { id }, data: { newKop: 1 } })),
  ).rejects.toThrow(/історію цін/);
  await expect(attempt((tx, id) => tx.priceChange.delete({ where: { id } }))).rejects.toThrow(/історію цін/);
  // однакові «було» й «стало» не записуються
  await expect(
    db.priceChange.create({ data: { productId: product.id, field: "PRICE", oldKop: 5, newKop: 5 } }),
  ).rejects.toThrow();
});
