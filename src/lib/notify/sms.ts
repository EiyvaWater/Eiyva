import { log } from "@/lib/log";

/**
 * Надсилання коду входу.
 * Поки SMS-сервіс не підключено (немає SMS_PROVIDER у .env.local) — ТЕСТОВИЙ РЕЖИМ:
 * код друкується в консолі сервера (термінал з pnpm dev). На бойовому сервері без SMS вхід вимкнено.
 * Підключення (TurboSMS тощо) — перед запуском: тут з'явиться запит до API провайдера.
 */
export async function sendLoginCode(phone: string, code: string): Promise<{ delivered: boolean }> {
  if (!process.env.SMS_PROVIDER) {
    if (process.env.NODE_ENV === "production") throw new Error("SMS-сервіс не налаштовано");
    // свідомо без log(): у журнал коди не пишемо — це лише підказка розробнику в терміналі
    console.info(`\n  🔑 Код входу для +380 ${phone}: ${code}  (тестовий режим, SMS не надсилається)\n`);
    return { delivered: false };
  }
  log.error("sms.provider_not_implemented", { provider: process.env.SMS_PROVIDER });
  throw new Error(`SMS-провайдер ${process.env.SMS_PROVIDER} ще не підключено`);
}
