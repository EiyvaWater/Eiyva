/**
 * Початкові дані: категорії, товари й налаштування — з тих самих заглушок, що були в коді (src/lib/catalog/data.ts).
 * Повторний запуск безпечний (upsert): оновить назви й ціни, нічого не задублює.
 * Без персональних даних — клієнтів і замовлень тут немає.
 * Запуск: pnpm db:seed
 */
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import { categories, pricingSettings, products } from "../src/lib/catalog/data.ts";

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
      priceKop: p.priceKop,
      depositKop: p.depositKop,
      art: p.art,
      specs: p.specs,
      placeholder: p.placeholder,
      sort,
    };
    await db.product.upsert({ where: { sku: p.sku }, create: { sku: p.sku, ...data }, update: data });
  }

  const settings: Record<string, unknown> = {
    pricing: pricingSettings,
    // Скільки замовлень приймаємо на один інтервал доставки (ЗАГЛУШКА — уточнити за кількістю машин)
    slotCapacity: 20,
  };
  for (const [key, value] of Object.entries(settings)) {
    await db.setting.upsert({
      where: { key },
      create: { key, value: value as object },
      update: { value: value as object },
    });
  }

  console.info(
    `Seed: ${categories.length} категорії, ${products.length} товарів, ${Object.keys(settings).length} налаштування`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
