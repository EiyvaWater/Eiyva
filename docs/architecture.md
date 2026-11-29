# Архитектура проекта

Статус: **Этап 1 — утверждается владельцем**. Версия 1.0 (09.10.2026).

---

## 0. Журнал решений владельца

| Дата | Решение |
|---|---|
| 09.10.2026 | Название бренда — «Айсберг» (рабочее; **12.10.2026 заменено на Eiva**). Данные о воде, цены, контакты — заглушки, заменяются позже. |
| 09.10.2026 | Языки: **украинский — основной** (адреса без префикса, по умолчанию), **русский — дополнительный** (`/ru`). Схема как в ТЗ: next-intl, `hreflang`, поля БД `*Uk/*Ru`. (Ранее в тот же день было решение «только uk» — отменено владельцем.) |
| 09.10.2026 | Тексты пишем свои (не копируем с сайтов конкурентов: авторское право и дубли в SEO). |
| 09.10.2026 | Хостинг: разработка локально (PostgreSQL в Docker) → превью на **Vercel Hobby + Neon Free** → перед запуском **VPS (Hetzner) + Docker + Cloudflare**. Vercel Hobby не используется для боевого магазина (только некоммерческое использование). |
| 09.10.2026 | Домен — владелец оформляет сам и подключает к Cloudflare. |
| 09.10.2026 | Уведомления менеджеру о новых заказах — **Telegram-бот**. |
| 09.10.2026 | Фронтенд и бэкенд — одно Next.js-приложение (один деплой). Отдельно: PostgreSQL, Cloudflare R2 (картинки из админки), бэкапы. |

| 09.10.2026 | Локализация **без next-intl** — встроенный механизм Next.js 16 (`[lang]` + `next/root-params` + `proxy.ts`). Причина: меньше зависимостей, полная совместимость с Cache Components. Цена решения: слаги страниц одинаковые для uk и ru (`/katalog` и `/ru/katalog`). Тексты — TS-объекты `src/i18n/messages/{uk,ru}.ts`. |
| 09.10.2026 | Структура проекта переведена в `src/` (Next.js 16.4: `middleware` теперь называется `proxy.ts`; включены `cacheComponents` и `partialPrefetching`). |
| 09.10.2026 | Шрифт — Onest (next/font/google, latin + cyrillic). |
| 09.10.2026 | **Тёмная тема**: по умолчанию как в системе, переключатель ☀/☾ в шапке, выбор хранится в `localStorage`. Атрибут `data-theme` на `<html>` ставит инлайн-скрипт до отрисовки (`src/lib/theme.ts`; на Этапе 9 ему нужен nonce для CSP). Компоненты используют семантические цвета (`bg-page`, `text-fg`, `bg-primary`…), значения — в `globals.css`. |
| 10.10.2026 | Айсберг первого экрана — изображение владельца с прозрачным фоном (исходник `scripts/art/source/iceberg.png`). Скрипт `scripts/art/prepare.py` обрезает «тарелку» воды вокруг айсберга (поверхность воды рисует сайт), тонирует подводную часть в цвет воды, густеющий с глубиной (тонируется только сам лёд — никакого свечения и переходов в фон, края чёткие), и сохраняет `public/images/hero-iceberg-{768,1024}.v7.webp` (номер версии в имени — против кэша браузера). Анимация — из GIF владельца (`scripts/art/source/iceberg-anim.gif`, 32 кадра, 3.8 с): к PNG в высоком разрешении добавляется только «движение» GIF (кадр минус средний кадр), белый фон GIF не используется. Результат — видео H.264 `hero-iceberg-anim-{560,880}.v7.mp4` (~390/770 КБ) без прозрачности; кадры рисуются в `<canvas>` и вырезаются по форме статичной картинки (`iceberg-motion.tsx`; CSS-маска на `<video>` в Chromium не срабатывала — был виден прямоугольник видео). Видео грузится после загрузки страницы и плавно проявляется поверх статичной картинки, на паузе вне экрана; при `prefers-reduced-motion` и экономии трафика не грузится. Пути — `src/components/home/iceberg-assets.ts`. Небо и вода — CSS `.scene`, одна картинка для обеих тем. Линия воды в картинке — 29.02% высоты. На телефоне айсберг `min(82vw, 440px)`, линия воды сцены на 64% высоты первого экрана (вершина не заходит на подзаголовок); абзац-лид показывается с `lg`. Вода — насыщенная «атлантическая» синяя по просьбе владельца (10.10.2026): светлая тема `--water-top #2a78c4`, `--water-mid #1460aa`, `--d0 #0b4588`; тёмная `#0e5096` / `#0a3d78` / `#072b5a`. Подводная часть айсберга тонируется в тот же синий (`prepare.py`, v7). Временно до 3D-сцены. |
| 10.10.2026 | «Живая» вода первого экрана — `src/components/home/water-fx.tsx`: один WebGL-шейдер на `<canvas>` под айсбергом (поэтому на лёд эффекты не попадают): лёгкие волны и бегущие блики на поверхности, каустика у поверхности, качающиеся лучи, поднимающиеся частицы. Цвета неба/воды берёт из CSS-переменных темы и обновляется при её смене. Без зависимостей (~10 КБ). Разрешение ограничено (dpr ≤ 1.5); вне экрана и в фоновой вкладке анимация стоит; `prefers-reduced-motion` — один неподвижный кадр. Без WebGL/JS остаются статичные CSS `.scene-waterline` и `.scene-rays` (скрываются через `.scene[data-water="live"]`). |
| 10.10.2026 | Скорость загрузки (тест боевой сборки, главная): критичный путь телефона ≈ HTML 18 КБ + CSS 10 КБ + шрифты 50 КБ + айсберг 98–140 КБ (gzip); JS ≈ 150 КБ gzip, не блокирует отрисовку; видео айсберга грузится после `load`. Локально LCP 0.14 с (телефон) / 0.08 с (ноутбук), CLS 0, длинных задач нет, анимации 120 fps. Меры: `<picture>` — телефону максимум 768 px (вариант 600 px для экранов ≤2x), компьютеру 1024 px; `next.config.ts` — `Cache-Control: immutable` для `/images/*` (в именах версия). Оценка на медленном 4G: первый экран ≈ 2 с. Повторить Lighthouse после деплоя на Vercel. |
| 10.10.2026 | Этап 3 (вариант А — 2D-айсберг; 3D-попытка отложена в `git stash`). Погружение при прокрутке без библиотек (`dive.tsx`, scroll + rAF): живая вода стала «липкой» — полотно размером с экран (`position: sticky` внутри `.scene`, поэтому `.scene` — `overflow: clip`), шейдер каждый кадр получает положение поверхности (`u_surface` по `.scene-rays`): лучи и каустика остаются у поверхности и гаснут в глубине, частицы движутся вместе со страницей и их больше в глубине. Айсберг слегка отстаёт от страницы и приближается (`--berg-shift/--berg-scale`), но только после того, как поверхность ушла под шапку — иначе он «тонул» бы относительно воды. Индикатор глубины справа (только ≥ 1024 px): без минуса (по просьбе владельца, и в позначках секций тоже: 10/40/80 м), опорные точки — линия воды и `data-depth` у `DepthMark`; после самой глубокой отметки (80 м) держит максимум и исчезает, «подъёма» к 0 не показывает. Глубина считается по верхнему краю видимой области (под шапкой): индикатор появляется с 0 м только когда поверхность воды ушла под шапку — на поверхности его нет. Вода: мерцающий свет под поверхностью (крупные пузырьки пробовали — владелец попросил убрать), частицы вытягиваются при быстрой прокрутке (`u_vel`). Блоки секций плавно «всплывают» при появлении (`RevealOnScroll`, `data-reveal`; без JS и при reduced motion видно сразу). `prefers-reduced-motion`: без параллакса, вода — неподвижный кадр. |
| 11.10.2026 | Этап 3.4 — мобильная доработка: поля страницы (`container-page`), шапка, липкая панель и `scroll-padding-top` учитывают safe-area iPhone (`env(safe-area-inset-*)`, `viewport-fit=cover` уже был); липкая панель прячется, пока фокус в текстовом поле (клавиатура); эффекты погружения берут «стабильную» высоту экрана (меняется только при смене ширины), чтобы не дёргаться от адресной строки Safari; первый экран — `svh`, живая вода — `lvh`; все кнопки/ссылки на телефоне ≥ 44 px; индикатор глубины на телефоне — плашка под шапкой справа. `interactive-widget=resizes-content` не включали: на Android клавиатура меняла бы `svh` и высоту первого экрана. |
| 11.10.2026 | «Переливание» воды на всю глубину: каустика у поверхности яркая, дальше не исчезает, а держится мягким уровнем (30 %) по всей толще; частицы тоже. Второе полотно `WaterFx` в блоке `.deep` (обёртка «Якість» + «Переваги», общий фон d1→d3 вместо `.depth-quality/.depth-benefits`); оба полотна считают глубину от одной поверхности (`.scene-rays`), поэтому на стыке блоков шва нет; в конце `.deep` эффект гаснет маской (320 px). Хозяин полотна — `[data-water-host]`. |
| 12.10.2026 | Бренд — **Eiva** (латиницей во всех языках). Заменено: название в словарях uk/ru (шапка, подвал, заголовки страниц, товар «Eiva, 19 л», alt бутыли), надпись на бутыли, заглушки Telegram (`@eiva_water`) и SKU (`EIVA-19`). Айсберг остаётся визуальной метафорой («Iceberg Experience»), имена компонентов `iceberg-*` не менялись. |
| 12.10.2026 | Тема по умолчанию — **светлая** (белый фон) для всех, независимо от системной; тёмная — только по переключателю (выбор в localStorage). `themeInitScript` и `applyTheme()` (`src/lib/theme.ts`) заодно меняют `<meta name="theme-color">` под тему. |
| 12.10.2026 | **Этап 4 — попытка GSAP отменена владельцем** («стало хуже, вода дёргается, белая вспышка не нужна»): удалены `dive-motion.tsx` (GSAP/ScrollTrigger/SplitText), вспышка, ограничение воды 30 fps и автостраховка на телефонах. Вернулись `DiveParallax` и `RevealOnScroll` (этап 3). Оставлено то, что не меняет вид: AVIF-версии айсберга (на ~40% легче) и замер Web Vitals (`web-vitals.tsx` → `/api/vitals`). |
| 28.11.2026 | **GSAP возвращён по решению владельца** (ветка design/iceberg-3d, уровень motion-сайтов): `gsap` 3.15 (ScrollTrigger + SplitText, бесплатны с 3.13) — только для появления текста и блоков (`src/components/motion/`), океан и вода его не используют. Грузится лениво в браузере, при `prefers-reduced-motion` не подключается. Паттерны React Bits (SplitText, BlurText, CountUp, Magnet) переписаны на GSAP без Framer Motion. Lenis не используется — нативный скролл. |
| 12.10.2026 | Дрожание линии поверхности на телефоне при быстрой прокрутке: «липкое» полотно перерисовывается в rAF, а страницу браузер прокручивает отдельно — на кадр они расходятся. На сенсорных экранах (`pointer: coarse`) линию поверхности теперь рисует CSS (`.scene-waterline`: 1 px + бегущий блик на `transform`, двигается вместе со страницей), а шейдер — только мягкие эффекты (`u_surfaceFx = 0`). На компьютере линию рисует шейдер, при очень быстрой прокрутке она плавно гаснет. |
| 09.10.2026 | Сайт закрыт от индексации, пока `SITE_INDEXING` ≠ `true` (защищает превью на Vercel). |
| 14.10.2026 | **Этап 5.** Данные каталога — в коде до Этапа 6 (решение владельца). Ассортимент: вода 19 л, вода в малой таре, помпы и кулеры; цены — заглушки. Корзина — в браузере (localStorage), сумма в браузере только для показа; при оформлении сервер пересчитывает её сам и, если она отличается, просит подтвердить новую. Оформление без БД: заказ не сохраняется, страница успеха честно пишет о тестовом режиме. Дата доставки — с завтра, по киевскому времени. Оплата — при получении. |
| 15.10.2026 | **Этап 6.** База для разработки — PostgreSQL 17 в Docker на Mac владельца (DataGrip — клиент для просмотра). Prisma 7 с адаптером `@prisma/adapter-pg`, конфиг `prisma.config.ts` (читает `.env.local`). Уведомления о заказах — Telegram-бот (подключён). Вход клиентов — код по SMS, до выбора SMS-провайдера тестовый режим (код в терминале; в production без провайдера вход выключен). Лимиты частоты — в PostgreSQL, не в памяти. |
| 16.10.2026 | **Этап 7 (админка).** `/admin` — отдельный корневой layout (без шапки сайта, только uk, noindex), proxy не добавляет языковой префикс. Пароли сотрудников — **scrypt** (встроен в Node, без нативных пакетов; параметры хранятся в строке хеша) вместо argon2id. TOTP обязателен для всех ролей (RFC 6238, своя реализация + `qrcode`), секрет шифруется AES-256-GCM (`STAFF_TOTP_KEY`). Блокировка 15 мин после 5 ошибок. Журнал `audit_logs` защищён триггером от UPDATE/DELETE; поэтому сотрудников не удаляют, а отключают. Первый админ — `pnpm admin:create`. |
| 17.10.2026 | Бренд — **Eiyva** (вместо Eiva). Заменено везде, где его видят люди: тексты uk/ru, надпись на бутылях, админка, приложение-аутентификатор (Eiyva Admin), заглушка Telegram `@eiyva_water`. Технические имена: артикулы `EIYVA-…`, адреса товаров `/katalog/eiyva-…` (данные — миграцией `rename_eiyva`), номер заказа `EY-…` (старые остаются `EV-…`), cookies `eiyva_session`/`eiyva_staff`, корзина `eiyva-cart-v1`. Оставлены внутренние имена локальной базы (`eiva` в Docker и DataGrip) — их никто не видит; при создании боевой базы имя будет `eiyva`. |
| 17.10.2026 | Этап 7 завершён: раздел «Контент» (страницы, статьи, акции, документы, SEO, объявление) и история цен. Тексты из админки — собственная простая разметка без HTML (React выводит текст, ссылки по белому списку схем) вместо Markdown-библиотеки с HTML: меньше поверхность XSS, нечего чистить. Документы качества хранятся в PostgreSQL (`bytea`, ≤ 8 МБ, их единицы) — нет отдельного файлового хранилища до запуска; отдаются с `nosniff`, изображения — с CSP sandbox (для PDF sandbox ломает просмотр в Chrome). Загрузка — route handler, а не server action (лимит 1 МБ). Акции — информационные, скидки в корзине не считают (цена меняется в товаре). `ContentBlock` из плана заменён объявлением над шапкой + SEO-полями: блоки главной остаются в коде до появления реальных текстов. |
| 17.10.2026 | Этап 8 (LiqPay): API v7 с подписью SHA3-256 (документация LiqPay местами показывает старый SHA-1 из v3 — версия настраивается `LIQPAY_API_VERSION`, «запасной» проверки вторым алгоритмом нет). Каждая попытка оплаты — свой `order_id` (`EY-…-N`). Результат приходит тремя путями (callback, проверка при возврате клиента, кнопка в админке) — все через одну идемпотентную функцию с блокировкой строки платежа; деньги засчитываются только при точном совпадении суммы и валюты; `PAID` не откатывается поздним `failure`. Статус `sandbox` = оплата только при `LIQPAY_SANDBOX=true` и не на production. Возврат — только полный и только админ. ПРРО (`rro_info`) — после решения бухгалтера. |
| 28.11.2026 | **Дизайн «BLUEPRINT / From the depth»** (ветка `design/motion-v2-build`, решение владельца — полный редизайн публичного сайта). Токены и компоненты — `src/styles/blue.css`, подключается в `src/app/[lang]/layout.tsx`, действует только при `<html data-skin="blue">` (админка — свой `<html>`, не меняется). Токены без `@layer` (перебивают `:root` из globals.css, семантические имена `--page/--fg/--primary…` прежние — старые страницы сразу в новой палитре), компоненты — подшар `components.blue` (утилиты Tailwind сильнее). День = «под водой днём» (светлые блоки, бирюзово-синие сцены), тёмная тема = «ночная глубина» (#020a14–#061a2e). Шапка и подвал — тёмное стекло в обеих темах (`.bx-chrome-vars` локально переопределяет семантические цвета). Дисплейный шрифт — Inter 200 (переменный Inter уже загружен, новых шрифтов нет). `THEME_COLORS` — тёмно-синие (цвет панели браузера = шапка). |
| 28.11.2026 | **Исключение из CLAUDE.md §5 (решение владельца):** на главной разрешены закреплённые (pin) scroll-сцены `ScrollSequence` (`src/components/motion/scroll-sequence.tsx`) — каждая не длиннее 3 экранов; ссылка «к заказу» видна всё время сцены; при `prefers-reduced-motion` и без JS закрепления нет (статичный постер, текст по порядку). Кадры — `public/media/sequences/<scene>/<desktop|mobile>-<day|night>/0001.webp…`, реестр `src/lib/sequences.ts`; пока кадров нет — «заглушка»: плита на canvas с медленным наездом камеры. |

Если раздел ниже противоречит журналу — действует журнал.

---

## 1. Анализ ТЗ

### 1.1 Ключевые зависимости

| Что | Зависит от |
|---|---|
| Продуктовая секция главной, каталог, корзина (Этап 5) | Модели `Product`, цены, правила залога (Этап 6) |
| Оформление заказа | Зоны и слоты доставки, правила оплаты, антидубль |
| LiqPay (Этап 8) | Модели `Order`/`Payment`, публичный HTTPS-URL для callback |
| Личный кабинет | Авторизация клиента (SMS-OTP → нужен SMS-провайдер) |
| Админка | RBAC + MFA (Этап 7 опирается на auth из Этапа 6) |
| SEO-страницы, блог | Модели контента (`Article`, `PageSeo`, `ContentBlock`) и админ-редактор |
| Аналитика | Cookie-consent (Consent Mode v2) |
| Iceberg-анимация | 3D-ассет айсберга (модель/рендеры) — внешний ресурс |

### 1.2 Противоречия и как их решаем

1. **Порядок этапов 5 и 6.** Каталог и корзина (Этап 5) нуждаются в серверных ценах, а БД появляется на Этапе 6. Писать временный mock-слой, а затем переписывать — двойная работа. **Предложение:** в начале Этапа 5 поднять минимальную схему Prisma (`ProductCategory`, `Product`, `Setting`), остальное — на Этапе 6. Требует подтверждения.
2. **H1 главной «Чистота начинается с глубины»** не содержит коммерческого запроса «доставка воды Киев». **Решение:** H1 = слоган (визуально) + вторая строка внутри того же `<h1>`: «Доставка питної води 19 л по Києву». Визуально — подзаголовок, семантически — часть H1.
3. **«Огромный 3D-айсберг» vs «стабильная производительность и экономия батареи на мобильных».** **Решение:** многоуровневая система качества (раздел 9) — на большинстве смартфонов используется подготовленная секвенция кадров, а не real-time WebGL.
4. **«Цена» в продуктовой секции vs «не выдумывать цены».** Цены — редактируемые поля в БД с флагом плейсхолдера; без реальной цены `Product` schema.org не отдаёт `Offer`.
5. **«Контент доступен без JS» vs scroll-история.** История — это обычные HTML-секции; анимация лишь усиливает их. Без JS пользователь видит те же секции со статичными иллюстрациями.
6. **Framer Motion + GSAP одновременно** увеличивают бандл. **Решение:** GSAP для scroll, CSS-переходы для UI. Motion подключается только если появится задача, которую CSS решить не может (например, shared-layout анимация корзины), с записью обоснования.
7. **Районные SEO-страницы vs запрет дублей.** Одна хаб-страница «Зони доставки» с реальными условиями по районам. Отдельная страница района — только если у неё есть уникальные данные (окна доставки, особенности, отзывы).

### 1.3 Технические и бизнес-риски

| Риск | Влияние | Митигация |
|---|---|---|
| Нет 3D-ассета айсберга | Блокирует Этап 3–4 | Решить: заказ 3D-художника или собственная стилизованная модель (Blender) + рендер секвенции. Временно — 2.5D-слои из градиентов и SVG |
| **Фискализация (ПРРО)** при онлайн-оплате в Украине | Юридический | Уточнить у бухгалтера; при необходимости интеграция Checkbox/аналог — отдельная задача Этапа 8 |
| Apple Pay / Google Pay в LiqPay | Работают только при активации в мерчант-аккаунте | Показывать методы по флагам из `Setting`, до активации — пометка «неактивно» |
| SMS-провайдер для входа клиента | Стоимость, интеграция | Первый заказ без регистрации; вход по SMS-OTP подключается, когда выбран провайдер |
| Ёмкость слотов доставки (гонка при одновременных заказах) | Перебронирование | Транзакция + блокировка строки слота (`SELECT … FOR UPDATE`) |
| Хостинг и «приватное подключение к PostgreSQL» | Многие serverless-платформы требуют публичный endpoint БД | Рекомендация — VPS/Docker с приватной сетью (раздел 15) |
| Закон Украины о защите персональных данных | Юридический | Политика конфиденциальности, минимизация данных, сроки хранения, доступ по ролям |
| Слабые смартфоны и iOS Safari (адресная строка, память) | Рывки, вылеты вкладки | Tier-система, `svh/lvh`, лимит памяти кадров, автоматический даунгрейд по FPS |

---

## 2. Высокоуровневая схема

```
 Браузер (мобильный)                Cloudflare                      Origin (VPS / Docker, приватная сеть)
 ┌─────────────────────┐    HTTPS   ┌──────────────┐  Authenticated  ┌───────────────────────────────┐
 │ RSC HTML + минимум  │──────────▶│ CDN, WAF,    │──Origin Pulls──▶│ Reverse proxy (Caddy/Nginx)    │
 │ JS; lazy iceberg    │◀──────────│ DDoS, rate   │                 │   │                            │
 │ GTM после согласия  │           │ limit, cache │                 │ Next.js (standalone)           │
 └─────────────────────┘           └──────────────┘                 │  ├ app/ (RSC, route handlers)  │
            │ POST form                                              │  ├ server/modules (домены)     │
            ▼                                                        │  └ Prisma ──▶ PostgreSQL       │
 ┌─────────────────────┐   server_url callback (POST data+signature) │      (без публичного порта)    │
 │ LiqPay Checkout     │────────────────────────────────────────────▶│                               │
 └─────────────────────┘                                             │ Cron/worker: бэкапы, очистка  │
                                                                     └───────────────────────────────┘
                     Внешние: SMS-провайдер · Sentry · GA4/GTM · объектное хранилище бэкапов (шифрование)
```

Монолит Next.js с чётко отделённым доменным слоем. Микросервисы не нужны на этом масштабе; доменные модули позволяют вынести части позже.

---

## 3. Стек и зависимости

| Пакет | Зачем | Этап |
|---|---|---|
| next, react, react-dom | Фреймворк | 2 |
| typescript, eslint, prettier | Качество кода | 2 |
| tailwindcss v4 | Стили, токены | 2 |
| next-intl | Локализация uk/ru, локализованные пути | 2 |
| gsap (+ ScrollTrigger) | Scroll-анимации | 3–4 |
| three, @react-three/fiber | Только desktop tier айсберга, lazy | 4 |
| zod | Валидация | 5 |
| prisma, @prisma/client | ORM, миграции | 5–6 |
| @node-rs/argon2 | Хэши паролей сотрудников | 6 |
| otplib (или аналог) | TOTP для MFA | 7 |
| pino | Структурные логи с редактированием ПДн | 6 |
| @sentry/nextjs | Мониторинг ошибок | 9 |
| vitest, @playwright/test, @axe-core/playwright | Тесты | 5+ |

**Сознательно не ставим:** UI-киты (свои компоненты по дизайн-системе), Lenis/smooth-scroll (нарушает нативный скролл), state-менеджеры (корзина — React context + localStorage), icon-библиотеки (свой набор SVG ~20 иконок), Redis (rate-limit сначала Cloudflare + Postgres; Redis — при росте нагрузки).

**Авторизация:** собственный небольшой модуль сессий (по образцу рекомендаций Lucia/OWASP), а не Auth.js: нужны DB-сессии, MFA-ступень, раздельные сессии сотрудников и клиентов, вход по телефону — кастомный модуль проще и прозрачнее.

---

## 4. Структура репозитория

```
.
├─ CLAUDE.md
├─ README.md
├─ .env.example
├─ docs/                       # architecture, design-system, development-plan, progress, runbooks/
├─ messages/                   # uk.json, ru.json
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts                  # тестовые данные без реальных ПДн
├─ public/
│  ├─ iceberg/                 # постеры и секвенции кадров (avif/webp) по tier
│  └─ models/                  # iceberg.glb (draco/meshopt), ktx2-текстуры
├─ src/
│  ├─ app/
│  │  ├─ [locale]/
│  │  │  ├─ (site)/            # публичные SEO-страницы (SSG/ISR)
│  │  │  ├─ (shop)/            # корзина, оформление, успех (dynamic, noindex)
│  │  │  └─ (account)/         # личный кабинет (dynamic, noindex)
│  │  ├─ admin/                # админка (uk, noindex, отдельный layout)
│  │  ├─ api/                  # route handlers: liqpay callback, health, cart quote…
│  │  ├─ sitemap.ts · robots.ts · manifest.ts
│  ├─ components/
│  │  ├─ ui/                   # Button, Input, Sheet, Toast… (дизайн-система)
│  │  ├─ layout/               # Header, Footer, StickyOrderBar, MobileMenu
│  │  ├─ iceberg/              # IcebergStage, tiers, SequencePlayer, R3FScene (lazy)
│  │  ├─ shop/                 # ProductCard, QuantityStepper, CartSheet, CheckoutForm
│  │  ├─ content/              # Prose, Breadcrumbs, FAQ, JsonLd
│  │  └─ admin/                # DataTable, StatusBadge, filters
│  ├─ lib/                     # клиент+сервер: format (деньги, телефон), i18n, analytics, seo
│  ├─ server/                  # ТОЛЬКО сервер (import 'server-only')
│  │  ├─ db.ts                 # Prisma client singleton
│  │  ├─ auth/                 # sessions, otp, mfa, rbac (permissions, requirePermission)
│  │  ├─ modules/
│  │  │  ├─ catalog/           # товары, категории
│  │  │  ├─ pricing/           # расчёт суммы, залог, доставка, скидки
│  │  │  ├─ cart/              # quote: пересчёт корзины по серверным ценам
│  │  │  ├─ orders/            # создание, state machine, идемпотентность
│  │  │  ├─ delivery/          # зоны, слоты, ёмкость, курьеры
│  │  │  ├─ payments/          # liqpay (sign, verify, callback), cash
│  │  │  ├─ bottles/           # учёт тары и залогов (ledger)
│  │  │  ├─ customers/         # клиенты, адреса
│  │  │  ├─ content/           # статьи, SEO-поля, ContentBlock
│  │  │  └─ audit/             # AuditLog
│  │  │     (в каждом: service.ts, repository.ts, schemas.ts, policies.ts, *.test.ts)
│  │  ├─ security/             # rate-limit, csrf/origin, headers, redact
│  │  └─ notifications/        # уведомления менеджеру/клиенту (SMS/Telegram/email)
│  ├─ middleware.ts            # локаль, базовые заголовки, защита /admin (первичная)
│  └─ styles/globals.css       # Tailwind + @theme токены
├─ tests/
│  ├─ integration/             # API + реальная тестовая БД (Docker)
│  └─ e2e/                     # Playwright: сценарий заказа на iPhone-viewport
└─ docker/                     # compose для dev (postgres) и prod
```

---

## 5. Карта страниц и маршрутов

`uk` — без префикса, `ru` — `/ru/...`. Пути локализуются через next-intl `pathnames`.

| # | Страница | uk | ru | Рендеринг | Индекс |
|---|---|---|---|---|---|
| 1 | Главная (айсберг) | `/` | `/ru` | SSG + ISR | ✅ |
| 2 | Каталог | `/katalog` | `/ru/katalog` | SSG + ISR | ✅ |
| 3 | Товар | `/katalog/[slug]` | `/ru/katalog/[slug]` | SSG + ISR | ✅ |
| 4 | Доставка домой | `/dostavka-vody-dodomu` | `/ru/dostavka-vody-na-dom` | SSG | ✅ |
| 5 | Доставка в офис | `/dostavka-vody-v-ofis` | `/ru/dostavka-vody-v-ofis` | SSG | ✅ |
| 6 | Корзина | `/koshyk` | `/ru/korzina` | dynamic | ❌ |
| 7 | Оформление | `/oformlennia` | `/ru/oformlenie` | dynamic | ❌ |
| 8 | Доставка и оплата | `/dostavka-i-oplata` | `/ru/dostavka-i-oplata` | SSG | ✅ |
| 9 | Акции | `/aktsii` (+ `/aktsii/[slug]`) | `/ru/akcii` | ISR | ✅ |
| 10 | О компании | `/pro-nas` | `/ru/o-nas` | SSG | ✅ |
| 11 | Контакты | `/kontakty` | `/ru/kontakty` | SSG | ✅ |
| 12 | Блог | `/blog` | `/ru/blog` | ISR | ✅ |
| 13 | Статья | `/blog/[slug]` | `/ru/blog/[slug]` | ISR | ✅ |
| 14 | Личный кабинет | `/kabinet` | `/ru/kabinet` | dynamic | ❌ |
| 15 | История заказов | `/kabinet/zamovlennia` | `/ru/kabinet/zakazy` | dynamic | ❌ |
| 16 | Успешный заказ | `/zamovlennia/[token]` | `/ru/zakaz/[token]` | dynamic | ❌ |
| 17 | Политика конфиденциальности | `/polityka-konfidentsiinosti` | `/ru/politika-konfidencialnosti` | SSG | ✅ |
| 18 | Условия покупки и возвратов | `/umovy-kupivli` | `/ru/usloviya-pokupki` | SSG | ✅ |
| + | Зоны доставки (хаб районов) | `/zony-dostavky` | `/ru/zony-dostavki` | SSG | ✅ |
| + | Вход | `/vkhid` | `/ru/vhod` | dynamic | ❌ |
| + | 404 / 500 | — | — | static | ❌ |

`[token]` на странице успеха — случайный публичный токен заказа, а не последовательный ID (защита от перебора).

**Админка** (`/admin`, только uk, `noindex`, отдельная сессия + MFA):
`/admin` (дашборд: новые заказы, сегодняшние доставки) · `/admin/orders`, `/admin/orders/[id]` · `/admin/deliveries` (по датам/слотам, назначение курьеров) · `/admin/courier` (мобильный экран курьера: мои доставки, отметка выдачи/возврата тары) · `/admin/customers`, `/admin/customers/[id]` · `/admin/products`, `/admin/prices` · `/admin/bottles` · `/admin/payments` · `/admin/content` (статьи, акции, SEO-поля, ContentBlock) · `/admin/delivery-settings` (зоны, слоты, выходные) · `/admin/staff` (пользователи, роли) · `/admin/audit` · `/admin/settings`.

---

## 6. Компоненты (верхний уровень)

- **Layout:** `SiteHeader` (компактный, прозрачный над hero → матовый при скролле), `MobileMenu` (bottom sheet), `StickyOrderBar` (липкая кнопка + телефон, появляется после hero, скрывается в корзине/оформлении), `SiteFooter`, `LanguageSwitcher`, `CookieConsent`.
- **Главная:** `HeroSurface`, `IcebergStage` (sticky-фон с выбором tier), `DepthSection` ×3 (история, качество, преимущества), `DepthIndicator` (тонкая шкала глубины), `ProductSpotlight` (переход к светлой продуктовой секции), `SkipToOrder`.
- **Магазин:** `ProductCard`, `ProductGallery`, `QuantityStepper`, `PriceTag`, `DepositNote`, `AddToCartButton`, `CartSheet`, `CartSummary`, `CheckoutForm` (шаги-аккордеон), `SlotPicker`, `AddressFields`, `PaymentMethodPicker`, `OrderStatusTimeline`.
- **Контент:** `Prose` (типографика статей), `Breadcrumbs`, `FAQ`, `JsonLd`, `DocumentLink` (сертификаты).
- **UI (дизайн-система):** см. `docs/design-system.md`.

---

## 7. Доменный слой (бизнес-логика)

Каждый модуль: `schemas.ts` (Zod), `repository.ts` (Prisma, только здесь SQL), `service.ts` (правила), `policies.ts` (кто может), тесты рядом.

Ключевые сервисы:

- `pricing.calculateQuote(items, addressZone, customerBottleBalance)` → строки, залог за тару, стоимость доставки, итог. Чистая функция — основа unit-тестов.
- `cart.quote(input)` — загрузка актуальных товаров/цен + `pricing`. Возвращает расхождения («цена изменилась», «товар недоступен»).
- `delivery.getAvailableSlots(zoneId, fromDate)` — учитывает cutoff, выходные, ёмкость.
- `orders.create(input, idempotencyKey)` — одна транзакция: пересчёт quote → проверка суммы, которую видел клиент → бронирование слота (`FOR UPDATE`) → upsert клиента/адреса → `Order` + `OrderItem` + `Delivery` + `Payment(PENDING)` → `AuditLog`. Повтор с тем же ключом возвращает тот же заказ.
- `orders.transition(orderId, to, actor)` — state machine:
  `NEW → CONFIRMED → ASSIGNED → OUT_FOR_DELIVERY → DELIVERED`; из `NEW/CONFIRMED/ASSIGNED` → `CANCELLED`; `OUT_FOR_DELIVERY → FAILED → (CONFIRMED)`.
- `payments.liqpay.*` — см. раздел 13.
- `bottles` — журнал движений (ledger), баланс = сумма движений; при доставке курьер фиксирует выданные/возвращённые бутыли.

---

## 8. API

Мутации из форм — **Server Actions** (встроенная проверка Origin), внешние интеграции и JSON-клиенты — **Route Handlers**.

| Метод | Путь / action | Назначение | Доступ |
|---|---|---|---|
| POST | `/api/cart/quote` | Пересчёт корзины по серверным ценам | публично, rate-limit |
| GET | `/api/delivery/slots?zone=&from=` | Доступные даты/интервалы | публично, rate-limit |
| action | `createOrder` | Оформление заказа (идемпотентно) | публично, rate-limit, антибот |
| POST | `/api/payments/liqpay/checkout` | Параметры `data`+`signature` для заказа | владелец заказа (token) |
| POST | `/api/payments/liqpay/callback` | Webhook LiqPay | проверка подписи, без cookie |
| GET | `/api/orders/[token]/status` | Статус заказа/оплаты на странице успеха | по токену |
| action | `requestOtp`, `verifyOtp`, `logout` | Вход клиента по телефону | rate-limit |
| action | `repeatOrder(orderId)` | Повторить заказ | Customer (свой заказ) |
| action | `admin.*` | Заказы, товары, цены, тара, курьеры, контент | RBAC + MFA |
| GET | `/api/health` | Проверка живости (без данных) | публично |

Формат ошибок: `{ error: { code, message, fields? } }`, коды стабильные (`PRICE_CHANGED`, `SLOT_FULL`, `OUT_OF_ZONE`, `VALIDATION`, `RATE_LIMITED`…), тексты локализуются на клиенте.

---

## 9. Iceberg Experience — техническая концепция

### 9.1 Принцип

Страница = обычные HTML-секции с текстом (SEO, доступность, работа без JS). Позади них — `position: sticky` слой `IcebergStage` высотой `100lvh`, который отображает «камеру», привязанную к прогрессу скролла (0 → 1). Сцена декоративна (`aria-hidden="true"`), её отключение не ломает ничего.

```
scroll 0.00 ─ Поверхность: айсберг над водой, лёгкое движение воды/камеры   (Hero, H1, CTA)
scroll 0.20 ─ Пересечение ватерлинии: преломление, смена света              (переход)
scroll 0.35 ─ Под водой: подводная часть айсберга, пузырьки                  (История воды)
scroll 0.60 ─ Средняя глубина: камера вдоль массива, темнее, бирюзовые лучи  (Качество)
scroll 0.80 ─ Глубина: тёмно-синий, редкие частицы                           (Преимущества)
scroll 0.95 ─ Подъём к свету → светлый фон                                   (Продукт и заказ)
```

### 9.2 Уровни качества (tiers)

| Tier | Кому | Реализация | Вес |
|---|---|---|---|
| **T0 Static** | `prefers-reduced-motion`, нет JS, `Save-Data`, ошибка загрузки | 4 статичные AVIF-иллюстрации (по одной на глубину) + CSS-градиент фона по секциям | ~300–400 КБ на мобильном |
| **T1 Sequence** (мобильный по умолчанию) | Большинство смартфонов | Предрендеренная секвенция кадров из той же 3D-сцены (Blender): 60–90 кадров, 750 px (1080 px для DPR≥3 на мощных), AVIF/WebP; отрисовка в `<canvas>` по прогрессу ScrollTrigger (`scrub`); пузырьки — лёгкий canvas-слой (≤ 40 частиц) | ~2–4 МБ, загрузка потоково: сначала ключевые кадры (каждый 8-й), затем заполнение |
| **T2 Real-time 3D** | Десктоп и мощные устройства (WebGL2, `deviceMemory ≥ 4`, ≥ 6 ядер, нет Save-Data) | React Three Fiber: glTF-айсберг (Draco/meshopt, KTX2-текстуры, ≤ 1,5 МБ), шейдер поверхности воды, туман глубины, камера по сплайну, `frameloop="demand"`, DPR ≤ 1,75 | lazy-чанк three ≈ 200–250 КБ gzip + ассеты |

Выбор tier: синхронная проверка media/hints → T1 по умолчанию на мобильных → попытка T2 только на десктопе. **Автодаунгрейд:** если средний FPS < 45 за 2 с — переход T2→T1, T1→T0. Пауза рендера, когда сцена вне экрана или вкладка скрыта (`IntersectionObserver`, `visibilitychange`).

Единый источник визуала — одна 3D-сцена в Blender: из неё рендерятся постеры (T0), секвенция (T1) и экспортируется glTF (T2). Это гарантирует одинаковый образ на всех устройствах.

### 9.3 LCP и загрузка

- LCP-элемент — постер hero (AVIF, `priority`, `fetchPriority="high"`, ≤ 120 КБ на мобильном) + H1 в HTML.
- Анимационный модуль загружается `dynamic import` после `requestIdleCallback`/первого взаимодействия; canvas появляется кроссфейдом поверх постера → без CLS.
- Секвенция не грузится, пока пользователь не начал скроллить или не прошло idle-время.

### 9.4 Анимация и скролл

- GSAP ScrollTrigger: один мастер-триггер на всю историю (`scrub: 0.5`), без `pin` с большими спейсерами; секции имеют естественную высоту (история ≈ 4–5 экранов на мобильном).
- `--depth` (0–1) записывается в CSS-переменную → цвет фона, оттенок текста, плотность пузырьков интерполируются в CSS.
- Появление текста: `IntersectionObserver` + CSS-классы (opacity/translateY, 400–700 мс), уважает reduced-motion.
- iOS: единицы `svh/lvh`, `ScrollTrigger.config({ ignoreMobileResize: true })`, без `normalizeScroll` (перехватывает скролл).
- Касания: нет обработчиков `touchmove` с `preventDefault`; нативная инерция сохраняется.

### 9.5 Путь к заказу во время истории

- В hero — CTA «Замовити воду» (якорь на продуктовую секцию / переход в каталог).
- Ссылка «Пропустити до замовлення ↓» сразу под CTA.
- `StickyOrderBar` появляется после hero и доступен на всей глубине.

---

## 10. База данных (черновик схемы Prisma)

Конвенции: `id` — `cuid2`/`uuid`; деньги `Int` (копейки); `createdAt/updatedAt` везде; мягкое удаление (`deletedAt`) для клиентских данных; CHECK-ограничения добавляются SQL в миграции (`priceKop >= 0`, `quantity > 0`).

```prisma
enum RoleKey        { ADMIN MANAGER COURIER CUSTOMER }
enum Locale         { uk ru }
enum ProductKind    { WATER ACCESSORY EQUIPMENT }
enum OrderStatus    { NEW CONFIRMED ASSIGNED OUT_FOR_DELIVERY DELIVERED CANCELLED FAILED }
enum PaymentMethod  { LIQPAY CASH_ON_DELIVERY }
enum PaymentStatus  { PENDING PROCESSING SUCCESS FAILURE REFUNDED REVERSED EXPIRED }
enum DeliveryStatus { SCHEDULED ASSIGNED IN_TRANSIT DELIVERED FAILED CANCELLED }
enum BottleTxType   { ISSUED RETURNED DEPOSIT_CHARGED DEPOSIT_REFUNDED ADJUSTMENT }
enum ContentStatus  { DRAFT PUBLISHED ARCHIVED }

// ── Доступ ───────────────────────────────────────────────
model User {
  id            String    @id @default(cuid())
  email         String?   @unique           // сотрудники
  phone         String?   @unique           // E.164, клиенты и курьеры
  passwordHash  String?                     // argon2id, только сотрудники
  totpSecretEnc String?                     // зашифрован ключом из env
  mfaEnabledAt  DateTime?
  isActive      Boolean   @default(true)
  roles         UserRole[]
  sessions      Session[]
  customer      Customer?
  deliveries    Delivery[] @relation("CourierDeliveries")
  auditLogs     AuditLog[]
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
}
model Role     { id String @id @default(cuid()); key RoleKey @unique; name String; users UserRole[] }
model UserRole { userId String; roleId String; user User @relation(fields:[userId], references:[id], onDelete: Cascade); role Role @relation(fields:[roleId], references:[id]); @@id([userId, roleId]) }
model Session {
  id          String   @id              // sha256(token); сам токен только в cookie
  userId      String
  user        User     @relation(fields:[userId], references:[id], onDelete: Cascade)
  kind        String                     // "customer" | "staff"
  mfaVerified Boolean  @default(false)
  expiresAt   DateTime
  lastSeenAt  DateTime @default(now())
  ipHash      String?
  userAgent   String?
  @@index([userId])
}
model OtpChallenge { id String @id @default(cuid()); phone String; codeHash String; attempts Int @default(0); expiresAt DateTime; consumedAt DateTime?; createdAt DateTime @default(now()); @@index([phone, createdAt]) }

// ── Клиенты ──────────────────────────────────────────────
model Customer {
  id               String   @id @default(cuid())
  userId           String?  @unique
  user             User?    @relation(fields:[userId], references:[id])
  name             String
  phone            String   @unique      // E.164
  email            String?
  locale           Locale   @default(uk)
  marketingConsent Boolean  @default(false)
  addresses        Address[]
  orders           Order[]
  bottleTxs        BottleTransaction[]
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
  deletedAt        DateTime?
}
model Address {
  id         String   @id @default(cuid())
  customerId String
  customer   Customer @relation(fields:[customerId], references:[id])
  zoneId     String?
  zone       DeliveryZone? @relation(fields:[zoneId], references:[id])
  city       String   @default("Київ")
  district   String
  street     String
  house      String
  apartment  String?
  entrance   String?
  floor      String?
  intercom   String?
  note       String?
  isDefault  Boolean  @default(false)
  createdAt  DateTime @default(now())
  deletedAt  DateTime?
  @@index([customerId])
}

// ── Каталог ──────────────────────────────────────────────
model ProductCategory { id String @id @default(cuid()); slug String @unique; nameUk String; nameRu String; sortOrder Int @default(0); isActive Boolean @default(true); products Product[] }
model Product {
  id                  String   @id @default(cuid())
  categoryId          String
  category            ProductCategory @relation(fields:[categoryId], references:[id])
  sku                 String   @unique
  slugUk              String   @unique
  slugRu              String   @unique
  nameUk              String
  nameRu              String
  descriptionUk       String
  descriptionRu       String
  kind                ProductKind
  volumeMl            Int?
  priceKop            Int
  depositKop          Int      @default(0)   // залог за тару (если возвратная)
  isReturnableBottle  Boolean  @default(false)
  isPricePlaceholder  Boolean  @default(true) // пока нет реальной цены
  isActive            Boolean  @default(true)
  sortOrder           Int      @default(0)
  images              ProductImage[]
  priceHistory        PriceHistory[]
  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
}
model ProductImage { id String @id @default(cuid()); productId String; product Product @relation(fields:[productId], references:[id], onDelete: Cascade); url String; altUk String; altRu String; width Int; height Int; sortOrder Int @default(0) }
model PriceHistory { id String @id @default(cuid()); productId String; product Product @relation(fields:[productId], references:[id]); priceKop Int; changedById String?; createdAt DateTime @default(now()); @@index([productId, createdAt]) }

// ── Заказы ───────────────────────────────────────────────
model Order {
  id              String        @id @default(cuid())
  number          Int           @unique @default(autoincrement()) // человекочитаемый № (отображение с префиксом)
  publicToken     String        @unique  // для страницы успеха/статуса
  idempotencyKey  String        @unique
  customerId      String
  customer        Customer      @relation(fields:[customerId], references:[id])
  addressId       String?
  address         Address?      @relation(fields:[addressId], references:[id])
  addressSnapshot Json
  status          OrderStatus   @default(NEW)
  paymentMethod   PaymentMethod
  subtotalKop     Int
  depositKop      Int           @default(0)
  deliveryFeeKop  Int           @default(0)
  discountKop     Int           @default(0)
  totalKop        Int
  currency        String        @default("UAH")
  comment         String?
  locale          Locale
  items           OrderItem[]
  payments        Payment[]
  delivery        Delivery?
  statusHistory   OrderStatusHistory[]
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  @@index([status, createdAt])
  @@index([customerId, createdAt])
}
model OrderItem { id String @id @default(cuid()); orderId String; order Order @relation(fields:[orderId], references:[id], onDelete: Cascade); productId String; product Product @relation(fields:[productId], references:[id]); nameSnapshot String; unitPriceKop Int; depositKop Int @default(0); quantity Int; lineTotalKop Int; @@unique([orderId, productId]) }
model OrderStatusHistory { id String @id @default(cuid()); orderId String; order Order @relation(fields:[orderId], references:[id], onDelete: Cascade); from OrderStatus?; to OrderStatus; actorId String?; note String?; createdAt DateTime @default(now()); @@index([orderId]) }

// ── Оплаты ───────────────────────────────────────────────
model Payment {
  id                String        @id @default(cuid())  // = order_id для LiqPay
  orderId           String
  order             Order         @relation(fields:[orderId], references:[id])
  method            PaymentMethod
  status            PaymentStatus @default(PENDING)
  amountKop         Int
  currency          String        @default("UAH")
  providerPaymentId String?       @unique
  providerStatus    String?
  refundedKop       Int           @default(0)
  paidAt            DateTime?
  events            PaymentEvent[]
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt
  @@index([orderId])
}
model PaymentEvent { id String @id @default(cuid()); paymentId String; payment Payment @relation(fields:[paymentId], references:[id]); providerStatus String; dataHash String @unique; signatureValid Boolean; payload Json; createdAt DateTime @default(now()) } // payload без карточных данных

// ── Доставка ─────────────────────────────────────────────
model DeliveryZone { id String @id @default(cuid()); nameUk String; nameRu String; districts String[]; feeKop Int @default(0); minOrderKop Int @default(0); isActive Boolean @default(true); slots DeliverySlot[]; addresses Address[] }
model DeliverySlot { id String @id @default(cuid()); zoneId String?; zone DeliveryZone? @relation(fields:[zoneId], references:[id]); weekday Int; startMin Int; endMin Int; capacity Int; cutoffMinBefore Int @default(120); isActive Boolean @default(true); deliveries Delivery[] }
model DeliveryException { id String @id @default(cuid()); date DateTime @db.Date; slotId String?; isClosed Boolean @default(true); capacityOverride Int?; note String? ; @@index([date]) }
model Delivery {
  id               String         @id @default(cuid())
  orderId          String         @unique
  order            Order          @relation(fields:[orderId], references:[id])
  date             DateTime       @db.Date
  slotId           String
  slot             DeliverySlot   @relation(fields:[slotId], references:[id])
  courierId        String?
  courier          User?          @relation("CourierDeliveries", fields:[courierId], references:[id])
  status           DeliveryStatus @default(SCHEDULED)
  bottlesDelivered Int            @default(0)
  bottlesReturned  Int            @default(0)
  deliveredAt      DateTime?
  note             String?
  @@index([date, slotId])
  @@index([courierId, date])
}

// ── Тара ─────────────────────────────────────────────────
model BottleTransaction { id String @id @default(cuid()); customerId String; customer Customer @relation(fields:[customerId], references:[id]); orderId String?; deliveryId String?; type BottleTxType; quantity Int; depositKop Int @default(0); actorId String?; note String?; createdAt DateTime @default(now()); @@index([customerId, createdAt]) }

// ── Контент и настройки ─────────────────────────────────
model Article   { id String @id @default(cuid()); slugUk String @unique; slugRu String @unique; titleUk String; titleRu String; excerptUk String; excerptRu String; bodyUk String; bodyRu String; coverUrl String?; status ContentStatus @default(DRAFT); seoTitleUk String?; seoTitleRu String?; seoDescUk String?; seoDescRu String?; publishedAt DateTime?; authorId String?; updatedAt DateTime @updatedAt }
model Promotion { id String @id @default(cuid()); slugUk String @unique; slugRu String @unique; titleUk String; titleRu String; bodyUk String; bodyRu String; startsAt DateTime; endsAt DateTime?; status ContentStatus @default(DRAFT) }
model PageSeo   { id String @id @default(cuid()); routeKey String @unique; titleUk String; titleRu String; descUk String; descRu String; ogImageUrl String?; noindex Boolean @default(false) }
model ContentBlock { key String @id; valueUk String; valueRu String; isPlaceholder Boolean @default(true); updatedAt DateTime @updatedAt } // факты о воде, тексты секций
model Document  { id String @id @default(cuid()); titleUk String; titleRu String; fileUrl String; issuedBy String?; validUntil DateTime?; isPublic Boolean @default(true) } // сертификаты
model Setting   { key String @id; value Json; updatedAt DateTime @updatedAt }

// ── Аудит и безопасность ────────────────────────────────
model AuditLog { id String @id @default(cuid()); actorId String?; actor User? @relation(fields:[actorId], references:[id]); action String; entityType String; entityId String?; before Json?; after Json?; ipHash String?; createdAt DateTime @default(now()); @@index([entityType, entityId]); @@index([actorId, createdAt]) }
model RateLimitBucket { key String; windowStart DateTime; count Int; @@id([key, windowStart]) }
```

Покрытие требований ТЗ: Customers, Addresses, Products, ProductCategories, Orders, OrderItems, Payments, Deliveries, BottleTransactions, Users, Roles, AuditLogs — ✅. Дополнительно: сессии, OTP, слоты/зоны, контент, документы, история цен и статусов, события оплат.

**DataGrip:** отдельная роль БД `readonly_analyst` (только SELECT, без таблиц сессий/OTP), подключение через SSH-туннель к приватной сети — порт PostgreSQL наружу не публикуется.

---

## 11. Админ-панель и RBAC

| Право | Admin | Manager | Courier | Customer |
|---|:-:|:-:|:-:|:-:|
| Просмотр/подтверждение заказов, смена статусов | ✅ | ✅ | только свои доставки: `IN_TRANSIT/DELIVERED/FAILED` | — |
| Поиск клиентов, карточка клиента | ✅ | ✅ | имя, телефон, адрес своих доставок | свой профиль |
| Товары, категории | ✅ | ✅ | — | — |
| Цены | ✅ | ✅ (в AuditLog) | — | — |
| Учёт бутылей | ✅ | ✅ | отметка выдачи/возврата в своей доставке | свой баланс |
| Назначение курьеров, слоты | ✅ | ✅ | — | — |
| Платежи (просмотр), возвраты | ✅ | просмотр | — | свои |
| SEO-контент, статьи, акции | ✅ | ✅ | — | — |
| Сотрудники и роли, настройки, журнал аудита | ✅ | журнал (чтение) | — | — |

Проверка: `requirePermission(session, 'orders.update', { resource })` в каждом action/handler; middleware — только первичный фильтр. Сессия сотрудника без пройденной MFA имеет доступ лишь к экрану ввода TOTP.

---

## 12. Путь клиента

```
1. Главная (hero) ── «Замовити воду» ───────────────┐
   │ скролл: история → качество → преимущества       │
   ▼                                                 ▼
2. Продуктовая секция / Каталог / Карточка товара
   выбор воды 19 л, количество (stepper), доп. товары
   │ «Додати в кошик»  или  «Замовити зараз» (сразу в оформление с этим товаром)
   ▼
3. Корзина (bottom sheet на мобильном / страница /koshyk)
   серверный пересчёт: цены, залог за тару, доставка; предупреждения об изменениях
   ▼
4. Оформление — одна страница, 4 компактных блока:
   (а) Контакты: имя, телефон (+380, маска)
   (б) Адрес: район (→ зона), улица, дом, кв.; подъезд/этаж — свёрнуто «додатково»
       + вопрос «Є порожні бутлі на обмін? Скільки?» → влияет на залог
   (в) Дата и интервал: чипсы ближайших доступных слотов
   (г) Оплата: LiqPay (Apple Pay / Google Pay / картка) или при отриманні; комментарий
   Итог: строки, залог, доставка, сумма → «Підтвердити замовлення»
   ▼
5. Сервер: валидация → quote → сверка суммы → слот → заказ (транзакция, idempotencyKey)
   ├─ ошибка PRICE_CHANGED/SLOT_FULL → понятное сообщение, форма сохранена
   ├─ CASH_ON_DELIVERY → 7
   └─ LIQPAY → 6
6. LiqPay Checkout → callback на сервер (подпись) → статус оплаты → возврат на result_url
   ▼
7. Страница успеха /zamovlennia/[token]: номер, дата/интервал, сумма, статус оплаты
   (опрос статуса, если callback ещё не пришёл), «Повторити замовлення», телефон
   уведомление менеджеру; SMS клиенту (если подключён провайдер)
   ▼
8. Менеджер подтверждает → курьер назначен → доставка → курьер отмечает тару → DELIVERED
9. Повторный заказ: кабинет (вход по SMS-коду) → «Повторити» → оформление с предзаполнением
```

Минимум полей для первого заказа: имя, телефон, район, улица, дом, (кв.), слот, способ оплаты.

---

## 13. LiqPay

- API Checkout, `version: 3`, `action: "pay"`, `currency: "UAH"`, `order_id = Payment.id`, `amount` из БД, `server_url` (callback), `result_url` (страница успеха), `language` = локаль, `sandbox: 1` до запуска.
- Подпись: `data = base64(json)`, `signature = base64(sha1(private_key + data + private_key))` — только на сервере.
- Callback: проверка подписи (сравнение в постоянное время) → декод → поиск `Payment` по `order_id` → сверка `amount`/`currency` с БД → запись `PaymentEvent` (уникальный `dataHash` = защита от повторной обработки) → допустимый переход статуса (повторный `success` игнорируется) → при успехе — событие аналитики `payment_success` (server-side) и уведомление.
- На странице успеха — дополнительная сверка через API статуса LiqPay, если callback задерживается.
- Возвраты — action `refund` из админки (только Admin), если поддерживается методом.
- Методы Apple Pay / Google Pay включаются флагами `Setting` после активации в кабинете мерчанта; до этого — подпись «тимчасово недоступно».
- Ключи: `LIQPAY_PUBLIC_KEY`, `LIQPAY_PRIVATE_KEY`, `LIQPAY_SANDBOX`. Точные параметры сверяются с официальной документацией LiqPay на Этапе 8.

---

## 14. SEO

- Метаданные: `generateMetadata` на каждом маршруте; источники — `PageSeo` (статичные страницы), поля товаров/статей.
- `alternates`: `canonical` на себя, `languages: { uk, ru, 'x-default': uk-URL }`.
- `sitemap.ts`: все индексируемые страницы обоих языков + товары + статьи + акции с `lastModified`.
- `robots.ts`: `Disallow: /admin, /api, /koshyk, /oformlennia, /kabinet, /zamovlennia` (+ ru-аналоги); ссылка на sitemap.
- JSON-LD: `Organization` + `LocalBusiness` (главная, контакты; NAP только реальный), `WebSite`, `Product` + `Offer` (только при реальной цене), `BreadcrumbList` (все внутренние), `Article` (блог), `FAQPage` (где реальные FAQ), `OfferCatalog` (каталог).
- Целевые запросы → страницы:
  - «доставка води Київ» → главная (+ хаб «Зони доставки»)
  - «замовити воду 19 літрів Київ» → карточка товара 19 л / каталог
  - «доставка води додому» → `/dostavka-vody-dodomu`
  - «доставка води в офіс» → `/dostavka-vody-v-ofis`
  - «купити питну воду» → каталог
  - «доставка води по районах Києва» → `/zony-dostavky`
- Перелинковка: хлебные крошки; блоки «Схожі статті» и «Замовити воду» в статьях; footer со всеми коммерческими страницами; из страниц доставки — в каталог и зоны.
- Без автоматического редиректа по `Accept-Language` (мешает краулерам) — только ненавязчивая подсказка сменить язык.

## 15. Локализация


- next-intl, `localePrefix: 'as-needed'`, `defaultLocale: 'uk'`, локализованные `pathnames`.
- Интерфейс — `messages/{uk,ru}.json`; контент из БД — поля `*Uk/*Ru`.
- Переключатель языка ведёт на эквивалентную страницу (включая слаги товаров/статей).
- Форматирование: `Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH' })`, даты в `Europe/Kyiv`.
- Админка — только украинский (не индексируется).

## 16. Безопасность (сводка; детальный чек-лист — Этап 9)

- **Периметр:** Cloudflare proxy (Full strict TLS, Origin CA, Authenticated Origin Pulls, firewall на origin пускает только IP Cloudflare), Managed WAF Rules, rate-limit на `/api/*`, `createOrder`, OTP, вход в админку; Turnstile на оформлении и OTP при подозрительной активности.
- **Приложение:** Zod на каждом входе; Prisma (параметризованные запросы, `$queryRaw` только с tagged template); React-экранирование + запрет `dangerouslySetInnerHTML` кроме санитизированного Markdown статей; CSP с nonce, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `frame-ancestors 'none'`.
- **CSRF:** Server Actions (проверка Origin встроена) + SameSite cookies; route handlers с мутацией проверяют `Origin`; LiqPay callback защищён подписью.
- **Аутентификация:** сотрудники — email + argon2id + обязательный TOTP, блокировка после N попыток, сессия 8 ч, ротация при повышении привилегий; клиенты — SMS-OTP (6 цифр, 5 мин, 5 попыток, лимит отправок).
- **Данные:** PostgreSQL только в приватной сети, TLS, отдельные роли (app, migrate, readonly); TOTP-секреты шифруются (AES-256-GCM, ключ в env); ПДн маскируются в логах (pino redact) и не попадают в dataLayer/Sentry.
- **Бэкапы:** ежедневный `pg_dump` + WAL-архивация, шифрование (age/GPG) перед выгрузкой во внешнее хранилище, хранение 30 дней, ежемесячная проверка восстановления на отдельном инстансе; runbook инцидентов в `docs/runbooks/`.
- **Мониторинг:** Sentry (scrubbing ПДн), security-лог (входы, отказы в доступе, смена ролей/цен, ошибки подписи LiqPay), алерты.

## 17. Аналитика

- GTM грузится только после согласия; Consent Mode v2 по умолчанию `denied`.
- События dataLayer: `click_order_cta`, `add_to_cart`, `begin_checkout`, `purchase` (заказ создан), `payment_success` (подтверждено сервером, Measurement Protocol), `repeat_order`, `click_phone`.
- В события — только номер заказа, суммы, товары; без телефона, имени, адреса.
- Search Console: верификация через DNS (Cloudflare); Google Business Profile — ссылки и NAP, совпадающие с `LocalBusiness`.

## 18. Производительность — бюджеты

| Метрика | Цель |
|---|---|
| LCP (мобильный, 4G) | ≤ 2,5 с (цель 1,8 с) |
| INP | ≤ 200 мс |
| CLS | ≤ 0,1 (цель 0,02) |
| JS главной до взаимодействия | ≤ 130 КБ gzip (без lazy-сцены) |
| Hero-постер | ≤ 120 КБ AVIF (мобильный) |
| Шрифты | 1 variable-файл, сабсеты latin + cyrillic, `display: swap`, preload |

Контроль: Lighthouse CI в пайплайне, `web-vitals` RUM в GA4, ручные замеры на реальных устройствах (бюджетный Android + iPhone).

## 19. Тестирование

- **Unit (Vitest):** pricing, state machines, слоты/cutoff, подпись LiqPay, RBAC-политики, форматирование.
- **Integration:** route handlers и actions на тестовой PostgreSQL (Docker), включая гонку за слот и повтор idempotencyKey, повторный callback.
- **E2E (Playwright, iPhone 13 и Pixel 7 viewport):** главная → каталог → корзина → оформление → успех (наличными и LiqPay sandbox).
- **A11y:** axe в E2E; ручная проверка клавиатуры и VoiceOver.
- **Security:** `pnpm audit`, проверка заголовков, тесты доступа ко всем admin-actions без прав.

## 20. Инфраструктура и деплой (рекомендация, требует решения)

- **Вариант A (рекомендуется):** VPS (Docker Compose): Next.js standalone + PostgreSQL в приватной сети + Caddy; Cloudflare перед origin; CI (GitHub Actions) → сборка образа → деплой; staging + production.
- **Вариант B:** Vercel + managed PostgreSQL. Проще, но БД доступна по публичному endpoint (только с TLS и IP-ограничениями) — противоречит требованию приватного подключения.
- Окружения: `development`, `staging` (LiqPay sandbox), `production`.
