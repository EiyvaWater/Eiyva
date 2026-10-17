import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma сама не читає .env.local (його читає лише Next.js) — підвантажуємо тут.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.mts",
  },
  datasource: {
    // міграції — прямим підключенням (у Neon це DATABASE_URL_UNPOOLED), застосунок — через пул (DATABASE_URL)
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  },
});
