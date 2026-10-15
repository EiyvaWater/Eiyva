import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// DATABASE_URL тощо для тестів роботи з базою (воркери успадковують змінні середовища)
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

/**
 * Наскрізні тести (E2E): справжній браузер проходить сайт як покупець.
 * Запуск: `pnpm test:e2e` (сам підніме `pnpm dev`, якщо сервер ще не запущений).
 * Перший раз потрібно завантажити браузер: `pnpm exec playwright install chromium`.
 */
const PORT = Number(process.env.E2E_PORT ?? 3000);

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "uk-UA",
    timezoneId: "Europe/Kyiv",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // тести логіки замовлень напряму з базою (без браузера)
    { name: "db", testMatch: /\.db\.spec\.ts$/ },
    { name: "mobile", testIgnore: /\.db\.spec\.ts$/, use: { ...devices["Pixel 7"] } },
    {
      name: "desktop",
      testIgnore: /\.db\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: `pnpm dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
