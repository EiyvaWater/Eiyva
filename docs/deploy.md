# Тестовий сайт на Vercel + Neon

Превʼю для перевірки (не бойовий запуск): Vercel Hobby + база Neon Free, регіон Франкфурт (ближче до Києва).
Сайт закритий від пошуковиків, доки `SITE_INDEXING` не `true`. Онлайн-оплата вимкнена, доки не задані ключі LiqPay.
⚠️ Vercel Hobby — лише для некомерційного використання; для бойового магазину потрібен Pro.

## Порядок (база — до першої збірки: сторінки каталогу збираються з даних у базі)

1. Перевірити збірку локально: `pnpm build`. Закомітити й запушити все.
2. Vercel → Add New → **Store** → **Neon** (Serverless Postgres) → Free, регіон **Frankfurt**. Відкрити створену базу → вкладка `.env.local` → **Show secret** → скопіювати `DATABASE_URL` і `DATABASE_URL_UNPOOLED`.
3. На Mac (змінні в команді важливіші за `.env.local`):
   ```
   DATABASE_URL_UNPOOLED="…" DATABASE_URL="…" pnpm db:deploy
   DATABASE_URL="…" pnpm db:seed
   DATABASE_URL="…" STAFF_TOTP_KEY="<той самий, що в Vercel>" pnpm admin:create
   ```
4. Vercel → Add New → **Project** → Import `water-delivery`. Project Name: `eiyva` (адреса буде eiyva-….vercel.app).
   - Framework: Next.js (визначиться сам). **Build Command**: `pnpm build:vercel` (Override).
   - Environment Variables — див. нижче.
   - Deploy.
5. Project → **Storage** → Connect Store → Neon-база з кроку 2 (додасть `DATABASE_URL` та інші змінні). Redeploy.
6. Відкрити адресу сайту, увійти в `/admin` (код — з додатку-автентифікатора; запис «Eiyva Admin» буде новий, бо інший ключ TOTP).

## Змінні середовища (Vercel → Settings → Environment Variables)

| Змінна | Значення |
|---|---|
| `AUTH_SECRET` | **новий**: `openssl rand -base64 48` |
| `STAFF_TOTP_KEY` | **новий**: `openssl rand -base64 32` (зберегти — потрібен для `admin:create`) |
| `NEXT_PUBLIC_SITE_URL` | `https://<адреса>.vercel.app` (після зміни — Redeploy) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | необовʼязково; краще окремий тестовий чат |
| `SMS_PROVIDER`, `TURBOSMS_TOKEN`, `TURBOSMS_SENDER` | вхід клієнтів за кодом: `turbosms`, токен і імʼя відправника з кабінету TurboSMS; без них вхід у кабінет не працює |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | додає Neon при підключенні сховища |

Не задавати: `LIQPAY_MOCK` (на Vercel не працює), `SITE_INDEXING`, ключі LiqPay (поки немає рішення).
Секрети з локального `.env.local` у Vercel не копіювати — на тестовому сайті свої.

## Міграції далі

`pnpm build:vercel` застосовує нові міграції перед кожною збіркою (`prisma migrate deploy` — лише додає, нічого не видаляє).
