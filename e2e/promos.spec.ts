import { expect, test } from "@playwright/test";
import { resetCustomer, resetOrderLimit } from "./test-customer";

/** Акції очима покупця: набір з «Акцій», повторна спроба, 5+1 на сторінці для офісу. Суми — за цінами каталогу. */

// телефон і комп'ютер перевіряються одночасно — у кожного свій клієнт і своя адреса
const customer = (project: string) =>
  project === "mobile" ? { phone: "990000021", house: "21" } : { phone: "990000022", house: "22" };

test.describe.configure({ mode: "serial" });
test.beforeAll(({}, info) => resetCustomer(customer(info.project.name).phone));
test.afterAll(({}, info) => resetCustomer(customer(info.project.name).phone));

test("стартовий набір: 399 грн, а вдруге — звичайна ціна з поясненням", async ({ page }, info) => {
  const { phone, house } = customer(info.project.name);
  for (const attempt of [1, 2]) {
    await page.goto("/aktsii");
    await page.getByRole("button", { name: "Взяти набір" }).click();
    const sheet = page.getByRole("dialog", { name: "Кошик" });
    await expect(sheet.locator("dl")).toContainText("Акція «Стартовий набір»");
    await expect(sheet.locator("dl")).toContainText(/−95\sгрн/);
    await expect(sheet.locator("dl")).toContainText(/999\sгрн/);
    await sheet.getByRole("link", { name: "Оформити замовлення" }).click();

    await page.getByLabel("Ім'я").fill("Тест");
    await page.getByLabel("Телефон").fill(phone);
    await page.getByLabel("Вулиця").fill("Акційна тестова");
    await page.getByLabel("Будинок").fill(house);
    await page.getByText("11:00–14:00").click();
    await page.getByRole("checkbox").check();
    await resetOrderLimit();
    await page.getByRole("button", { name: "Підтвердити замовлення" }).click();

    if (attempt === 2) {
      await expect(
        page.getByText(/діє лише на перше замовлення\. Сума без цієї акції — 1\s094\sгрн/),
      ).toBeVisible();
      await page.getByRole("button", { name: "Підтвердити з новою сумою" }).click();
    }
    await expect(page).toHaveURL(/\/zamovlennia\/[A-Za-z0-9_-]{20,}$/);
    await expect(page.getByRole("main")).toContainText(attempt === 1 ? /999\sгрн/ : /1\s094\sгрн/);
    await expect(page.getByText("Акція «Стартовий набір»")).toHaveCount(attempt === 1 ? 1 : 0);
  }
});

test("офіс: 6 бутлів за 850 грн, на п'яти — підказка про шостий", async ({ page }) => {
  await page.goto("/dostavka-vody-v-ofis");
  await page.getByRole("button", { name: "Замовити 6 бутлів" }).click();
  const sheet = page.getByRole("dialog", { name: "Кошик" });
  await expect(sheet.locator("dl")).toContainText(/−170\sгрн/);
  await expect(sheet.locator("dl")).toContainText(/2\s650\sгрн/); // 850 + застава 1800
  await sheet.getByRole("button", { name: "Менше" }).first().click();
  await expect(sheet.getByText("Додайте ще 1 бутель 19 л — він буде безкоштовним")).toBeVisible();
});

test("акції: 24 бутлі — ціна перераховується, у кошику та сама сума", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/aktsii");
  const pack = page.getByRole("region", { name: "5 + 1 у подарунок" });
  await pack.getByText("24", { exact: true }).click();
  await expect(pack).toContainText(/3\s400\sгрн/);
  await expect(pack).toContainText("У подарунок: 4 шт.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await pack.getByRole("button", { name: "Замовити" }).click();
  const totals = page.getByRole("dialog", { name: "Кошик" }).locator("dl");
  await expect(totals).toContainText(/−680\sгрн/);
  await expect(totals).toContainText(/10\s600\sгрн/); // 3400 + застава 7200
});

for (const path of ["/", "/katalog", "/aktsii", "/dostavka-vody-v-ofis", "/ru/aktsii"])
  test(`без горизонтальної прокрутки на 375 px: ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  });
