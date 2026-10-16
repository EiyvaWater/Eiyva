import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Єдине підключення до PostgreSQL на весь сервер.
 * У режимі розробки Next.js перезавантажує модулі після кожної правки — зберігаємо клієнт у globalThis,
 * щоб не відкривати нове підключення щоразу.
 * Тільки для серверного коду (сторінки, server actions, route handlers).
 */

const globalForDb = globalThis as unknown as { eivaDb?: PrismaClient };

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL не задано (див. .env.example)");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url, max: 10 }),
    // помилки запитів Prisma не друкує сама: їх ловить і записує в журнал наш код (src/lib/log.ts),
    // а очікувані (наприклад, дубль ключа замовлення при подвійному кліку) обробляються без шуму
    log: ["warn"],
  });
}

export const db = globalForDb.eivaDb ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.eivaDb = db;
