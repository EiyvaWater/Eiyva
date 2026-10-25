/**
 * Початкові дані: категорії, товари й налаштування — з тих самих заглушок, що були в коді (src/lib/catalog/data.ts).
 * Повторний запуск безпечний: оновить назви й описи товарів, нічого не задублює і не перезапише
 * те, що ведеться в адмінці (ціни, застави, видимість, налаштування, тексти сторінок, статті).
 * Без персональних даних — клієнтів і замовлень тут немає.
 * Запуск: pnpm db:seed
 */
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { categories, pricingSettings, products, retiredSkus } from "../src/lib/catalog/data.ts";
import { DEFAULT_ARTICLES } from "../src/lib/content/articles.ts";
import { DEFAULT_SITE_PAGES } from "../src/lib/content/defaults.ts";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  const categoryIds = new Map<string, number>();
  for (const [sort, c] of categories.entries()) {
    const data = {
      nameUk: c.name.uk,
      nameRu: c.name.ru,
      descriptionUk: c.description.uk,
      descriptionRu: c.description.ru,
      sort,
    };
    const row = await db.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, ...data },
      update: data,
    });
    categoryIds.set(c.slug, row.id);
  }

  for (const [sort, p] of products.entries()) {
    const categoryId = categoryIds.get(p.category);
    if (!categoryId) throw new Error(`Немає категорії ${p.category} для ${p.sku}`);
    const data = {
      slug: p.slug,
      categoryId,
      nameUk: p.name.uk,
      nameRu: p.name.ru,
      shortUk: p.short.uk,
      shortRu: p.short.ru,
      descriptionUk: p.description.uk,
      descriptionRu: p.description.ru,
      unitUk: p.unit.uk,
      unitRu: p.unit.ru,
      art: p.art,
      specs: p.specs,
      sort,
    };
    // Ціну, заставу й видимість після першого запуску веде адмінка — повторний seed їх не чіпає
    const commercial = {
      priceKop: p.priceKop,
      depositKop: p.depositKop,
      placeholder: p.placeholder,
    };
    await db.product.upsert({
      where: { sku: p.sku },
      create: { sku: p.sku, ...data, ...commercial },
      update: data,
    });
  }

  // Товари, яких більше немає в каталозі: не видаляємо (є в замовленнях), лише ховаємо з сайту
  const retired = await db.product.updateMany({
    where: { sku: { in: retiredSkus }, isActive: true },
    data: { isActive: false },
  });

  const settings: Record<string, unknown> = {
    pricing: pricingSettings,
    // Скільки замовлень приймаємо на один інтервал доставки (ЗАГЛУШКА — уточнити за кількістю машин)
    slotCapacity: 20,
  };
  // Налаштування теж змінюються в адмінці — створюємо лише відсутні
  for (const [key, value] of Object.entries(settings)) {
    await db.setting.upsert({ where: { key }, create: { key, value: value as object }, update: {} });
  }

  // Сторінки сайту: нові — створюємо; ще не відредаговані в адмінці (заглушки) — оновлюємо стартовим текстом.
  // Те, що змінили в адмінці (placeholder = false), seed не чіпає.
  let pagesCreated = 0;
  for (const [key, page] of Object.entries(DEFAULT_SITE_PAGES)) {
    const existing = await db.sitePage.findUnique({ where: { key }, select: { placeholder: true } });
    if (existing && !existing.placeholder) continue;
    await db.sitePage.upsert({
      where: { key },
      create: { key, ...page, placeholder: true },
      update: { ...page },
    });
    pagesCreated++;
  }

  // Статті блогу: лише відсутні (за адресою). Змінені в адмінці seed не чіпає; видалену статтю він створить знову —
  // щоб прибрати стартову статтю назавжди, краще зняти її з публікації (чернетка).
  let articlesCreated = 0;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- cover потрібен лише сайту, у базі його немає
  for (const { cover: _cover, publishedAt, ...article } of DEFAULT_ARTICLES) {
    const exists = await db.article.findUnique({ where: { slug: article.slug }, select: { id: true } });
    if (exists) continue;
    await db.article.create({
      data: { ...article, status: "PUBLISHED", publishedAt: new Date(`${publishedAt}T09:00:00Z`) },
    });
    articlesCreated++;
  }

  console.info(
    `Seed: ${categories.length} категорії, ${products.length} товарів, ${Object.keys(settings).length} налаштування, сторінок-заглушок оновлено: ${pagesCreated}, нових статей: ${articlesCreated}, приховано старих товарів: ${retired.count}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
