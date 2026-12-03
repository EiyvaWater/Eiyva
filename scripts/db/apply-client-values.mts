/**
 * Разово переносить у базу погоджені з клієнтом значення (грудень 2026):
 *  - ціни й застави товарів — з src/lib/catalog/data.ts (вода 170 грн, застава 300 грн, решта +5%);
 *    кожна зміна записується в історію цін (як із адмінки);
 *  - безкоштовна доставка — від 2 бутлів води (вартість доставки з бази не змінюється);
 *  - замовлення «на сьогодні» — до 12:00.
 * Повторний запуск безпечний: змінює лише те, що відрізняється.
 * Запуск: node scripts/db/apply-client-values.mts  (потім перезапустіть сайт, щоб скинути кеш)
 */
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";
import { pricingSettings, products } from "../../src/lib/catalog/data.ts";

for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  let changed = 0;
  for (const p of products) {
    const row = await db.product.findUnique({
      where: { sku: p.sku },
      select: { id: true, priceKop: true, depositKop: true },
    });
    if (!row) {
      console.log(`  ${p.sku}: немає в базі — пропускаю (запустіть pnpm db:seed)`);
      continue;
    }
    const history = [];
    if (row.priceKop !== p.priceKop)
      history.push({ productId: row.id, field: "PRICE" as const, oldKop: row.priceKop, newKop: p.priceKop });
    if (row.depositKop !== p.depositKop)
      history.push({
        productId: row.id,
        field: "DEPOSIT" as const,
        oldKop: row.depositKop,
        newKop: p.depositKop,
      });
    if (history.length === 0) continue;
    await db.$transaction([
      db.product.update({ where: { id: row.id }, data: { priceKop: p.priceKop, depositKop: p.depositKop } }),
      db.priceChange.createMany({ data: history }),
    ]);
    changed++;
    console.log(
      `  ${p.sku}: ${row.priceKop / 100} → ${p.priceKop / 100} грн` +
        (row.depositKop !== p.depositKop
          ? `, застава ${row.depositKop / 100} → ${p.depositKop / 100} грн`
          : ""),
    );
  }

  const pricingRow = await db.setting.findUnique({ where: { key: "pricing" } });
  const current = (pricingRow?.value ?? {}) as Record<string, unknown>;
  const pricing = {
    deliveryFeeKop:
      typeof current.deliveryFeeKop === "number" ? current.deliveryFeeKop : pricingSettings.deliveryFeeKop,
    freeDeliveryFromBottles: pricingSettings.freeDeliveryFromBottles,
    maxQty: typeof current.maxQty === "number" ? current.maxQty : pricingSettings.maxQty,
  };
  await db.setting.upsert({
    where: { key: "pricing" },
    create: { key: "pricing", value: pricing },
    update: { value: pricing },
  });

  const sameDayRow = await db.setting.findUnique({ where: { key: "sameDay" } });
  const sd = (sameDayRow?.value ?? {}) as Record<string, unknown>;
  const sameDay = { enabled: typeof sd.enabled === "boolean" ? sd.enabled : true, cutoff: "12:00" };
  await db.setting.upsert({
    where: { key: "sameDay" },
    create: { key: "sameDay", value: sameDay },
    update: { value: sameDay },
  });

  console.log(
    `Готово: товарів змінено — ${changed}; безкоштовна доставка від ${pricing.freeDeliveryFromBottles} бутлів; на сьогодні — до 12:00.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
