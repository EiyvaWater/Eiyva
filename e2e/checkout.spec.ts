import { expect, test, type Page } from "@playwright/test";
import { resetCustomer } from "./test-customer";

/**
 * Головний шлях покупця: каталог → кошик → оформлення → «Дякуємо!».
 * Ціни — заглушки з catalog/data.ts (бутель 170 грн, застава 300 грн, доставка 60 грн, безкоштовно від 2 бутлів).
 * Коли зміните ціни, оновіть очікувані суми нижче.
 */

// Ліміт «5 замовлень за 10 хвилин з однієї адреси» спрацьовує, якщо запускати тести кілька разів поспіль
// (кожен запуск — по замовленню з телефона й компʼютера). Скидаємо лічильник лише локальної бази перед тестами.
// Клієнт щоразу новий: накопичені бутлі чи минулі замовлення змінили б суму (акції).
const phoneFor = (project: string) => (project === "mobile" ? "990000031" : "990000032");
test.beforeAll(({}, info) => resetCustomer(phoneFor(info.project.name)));
test.afterAll(({}, info) => resetCustomer(phoneFor(info.project.name)));

test.beforeEach(async ({ page }) => {
  // кожен тест — з порожнім кошиком
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("e2e-init")) {
      localStorage.clear();
      sessionStorage.setItem("e2e-init", "1");
    }
  });
});

async function openCart(page: Page) {
  await page.getByRole("banner").getByRole("link", { name: /Кошик/ }).click();
  return page.getByRole("dialog", { name: "Кошик" });
}

test("покупка бутля 19 л з частковим обміном і оформлення", async ({ page }, info) => {
  await page.goto("/katalog");
  await expect(page.getByRole("heading", { level: 1, name: "Каталог" })).toBeVisible();

  const featured = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { level: 2, name: "Ейва, 19 л", exact: true }) });

  // до додавання питання про обмін немає
  await expect(featured.getByText("Є порожні бутлі 19 л на обмін?")).toHaveCount(0);

  await featured.getByRole("button", { name: "Додати Ейва, 19 л в кошик" }).click();
  // 3 бутлі
  const qty = featured.getByRole("group", { name: /Кількість: Ейва, 19 л/ });
  await qty.getByRole("button", { name: "Більше" }).click();
  await qty.getByRole("button", { name: "Більше" }).click();
  await expect(qty.locator("output")).toHaveText("3");

  // є 1 порожній бутель → застава за 2
  await featured.getByText("Так, обміняю").click();
  const exchange = featured.getByRole("group", { name: "Скільки порожніх віддасте?" });
  await exchange.getByRole("button", { name: "Менше" }).click();
  await exchange.getByRole("button", { name: "Менше" }).click();
  await expect(featured.getByText("За 2 шт. без обміну — застава 600 грн")).toBeVisible();

  // кошик у шторці: 510 товари + 600 застава, доставка безкоштовна (від 2 бутлів)
  const sheet = await openCart(page);
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Разом")).toBeVisible();
  await expect(sheet.locator("dl")).toContainText("510 грн");
  await expect(sheet.locator("dl")).toContainText("600 грн");
  await expect(sheet.locator("dl")).toContainText("безкоштовно");
  await expect(sheet.locator("dl")).toContainText(/1\s110\sгрн/);

  await sheet.getByRole("link", { name: "Оформити замовлення" }).click();
  await expect(page).toHaveURL(/\/oformlennia$/);
  await expect(page.getByRole("heading", { level: 1, name: "Оформлення замовлення" })).toBeVisible();

  // порожня форма → підказки під полями
  await page.getByRole("button", { name: "Підтвердити замовлення" }).click();
  await expect(page.getByText("Вкажіть ім'я")).toBeVisible();
  await expect(page.getByText("Перевірте номер: 9 цифр після +380")).toBeVisible();
  await expect(page.getByText("Оберіть інтервал")).toBeVisible();

  // заповнюємо
  await page.getByLabel("Ім'я").fill("Олена");
  await page.getByLabel("Телефон").fill(`0${phoneFor(info.project.name)}`);
  await expect(page.getByLabel("Телефон")).toHaveValue(/^99 000 00 3[12]$/);
  await page.getByLabel("Вулиця").fill("Хрещатик");
  await page.getByLabel("Будинок").fill("1");
  await page.getByText("11:00–14:00").click();
  await page.getByRole("checkbox").check();

  await page.getByRole("button", { name: "Підтвердити замовлення" }).click();

  // замовлення збережене в базі — відкривається сторінка за секретним токеном
  await expect(page).toHaveURL(/\/zamovlennia\/[A-Za-z0-9_-]{20,}$/);
  await expect(page.getByRole("heading", { name: "Дякуємо! Замовлення прийнято" })).toBeVisible();
  await expect(page.getByRole("main").getByText(/EY-\d{6}-\d{4}/)).toBeVisible();
  await expect(page.getByRole("main").getByRole("status")).toContainText("11:00–14:00");
  await expect(page.getByRole("main")).toContainText(/1\s110\sгрн/);

  // сторінка відкривається й після перезавантаження (дані з бази, а не з браузера)
  await page.reload();
  await expect(page.getByRole("main").getByText(/EY-\d{6}-\d{4}/)).toBeVisible();

  // кошик очищено
  await expect(page.getByRole("banner").getByRole("link", { name: "Кошик", exact: true })).toBeVisible();
});

test("головна: лічильник з 0, обмін з'являється після першого бутля", async ({ page }) => {
  await page.goto("/");
  const order = page.locator("#order");
  await order.scrollIntoViewIfNeeded();

  const qty = order.getByRole("group", { name: /Кількість бутлів/ });
  await expect(qty.locator("output")).toHaveText("0");
  await expect(order.getByText("Є порожні бутлі 19 л на обмін?")).toHaveCount(0);

  await qty.getByRole("button", { name: /Більше/ }).click();
  await expect(qty.locator("output")).toHaveText("1");
  await expect(order.getByText("Є порожні бутлі 19 л на обмін?")).toBeVisible();

  await qty.getByRole("button", { name: /Менше/ }).click();
  await expect(qty.locator("output")).toHaveText("0");
  await expect(order.getByText("Є порожні бутлі 19 л на обмін?")).toHaveCount(0);
});

test("російська версія: каталог і порожній кошик", async ({ page }) => {
  await page.goto("/ru/katalog");
  await expect(page.getByRole("heading", { level: 1, name: "Каталог" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Помпы и кулеры", exact: true })).toBeVisible();

  await page.goto("/ru/oformlennia");
  // та сама фраза є й у прихованій шторці кошика в шапці — шукаємо лише в основному вмісті
  await expect(page.getByRole("main").getByText("Корзина пуста")).toBeVisible();
});
