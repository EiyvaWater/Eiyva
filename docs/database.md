# База даних — інструкція

PostgreSQL 17 у Docker (локально), Prisma 7 (схема й міграції), DataGrip — для перегляду.

## Щоденне

| Що | Команда |
|---|---|
| Запустити базу | `docker compose up -d` |
| Зупинити (дані зберігаються) | `docker compose down` |
| Подивитися дані у вікні браузера | `pnpm db:studio` |
| Заповнити каталог і налаштування (повторно — безпечно) | `pnpm db:seed` |

Підключення: `localhost:5432`, база `eiva`, користувач `eiva`, пароль `eiva_dev` (лише для розробки, у `.env.local` → `DATABASE_URL`).

## Зміна схеми (нові таблиці/поля)

1. Змінити `prisma/schema.prisma`.
2. `pnpm db:migrate --name коротка-назва` — створить файл у `prisma/migrations/` і застосує його.
3. Обмеження, яких немає в мові Prisma (CHECK), — дописати SQL у файл міграції до застосування (`--create-only`, потім `pnpm db:migrate`).
4. Закомітити схему разом із папкою міграції. На бойовому сервері застосовується `pnpm db:deploy` (без видалень і питань).

Код клієнта бази (`src/generated/prisma`) не комітиться — він генерується `pnpm db:generate` і автоматично після `pnpm install`.

## Користувач лише для читання (DataGrip)

Щоб дивитися дані без ризику щось змінити:

```
docker exec -i eiva-db psql -U eiva -d eiva -v ro_password=придумайте-пароль < scripts/db/readonly-role.sql
```

У DataGrip — друге підключення: користувач `eiva_readonly` і ваш пароль. Будь-яка спроба змінити дані відхиляється; таблиці з хешами кодів входу й сесій для нього закриті.

## Резервна копія й відновлення

Копія (файл із датою в назві):
```
docker exec eiva-db pg_dump -U eiva -d eiva -Fc > backup-$(date +%Y%m%d-%H%M).dump
```

Відновлення в порожню базу (⚠ замінює поточні дані):
```
docker exec -i eiva-db pg_restore -U eiva -d eiva --clean --if-exists < backup-YYYYMMDD-HHMM.dump
```

Файли копій містять персональні дані клієнтів — не комітити й не пересилати. На бойовому сервері — щоденні автоматичні копії поза сервером (Етап 10).

## Корисні запити

Усі замовлення (нові зверху):
```sql
SELECT number, status, "contactName", '+380' || "contactPhone" AS phone,
       to_char("deliveryDate", 'DD.MM') AS date, slot, "totalKop" / 100.0 AS total_uah
FROM orders ORDER BY "createdAt" DESC;
```

Замовлення на день за інтервалами — див. історію в `docs/progress.md` (Етап 6) або попросіть зібрати потрібний звіт.

## Що де лежить

| Таблиця | Що в ній |
|---|---|
| `categories`, `products` | каталог (ціни в копійках) |
| `settings` | `pricing` (доставка, поріг безкоштовної), `slotCapacity` (замовлень на інтервал) |
| `customers`, `addresses` | клієнти (за телефоном) і їхні адреси |
| `orders`, `order_items`, `order_events` | замовлення, склад, історія статусів |
| `slot_bookings` | скільки замовлень прийнято на дату й інтервал |
| `bottle_movements` | рух бутлів у клієнта (заповнюватиметься з адмінки, Етап 7) |
| `otp_codes`, `sessions` | вхід клієнтів (лише хеші) |
| `rate_limits` | обмеження частоти запитів |
