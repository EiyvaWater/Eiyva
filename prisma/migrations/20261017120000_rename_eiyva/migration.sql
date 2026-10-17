-- Перейменування бренду Eiva → Eiyva в даних (схема не змінюється).
-- Товари: артикули (EIVA-… → EIYVA-…), адреси сторінок (eiva-… → eiyva-…), назви й описи.
-- Позиції вже оформлених замовлень — так само, щоб в адмінці й історії клієнта все було однаково.

UPDATE "products" SET
  "sku"           = replace("sku", 'EIVA', 'EIYVA'),
  "slug"          = regexp_replace("slug", '^eiva-', 'eiyva-'),
  "nameUk"        = replace("nameUk", 'Eiva', 'Eiyva'),
  "nameRu"        = replace("nameRu", 'Eiva', 'Eiyva'),
  "shortUk"       = replace("shortUk", 'Eiva', 'Eiyva'),
  "shortRu"       = replace("shortRu", 'Eiva', 'Eiyva'),
  "descriptionUk" = replace("descriptionUk", 'Eiva', 'Eiyva'),
  "descriptionRu" = replace("descriptionRu", 'Eiva', 'Eiyva'),
  "specs"         = replace("specs"::text, 'Eiva', 'Eiyva')::jsonb,
  "updatedAt"     = now()
WHERE "sku" LIKE 'EIVA%' OR "slug" LIKE 'eiva-%' OR "nameUk" LIKE '%Eiva%' OR "nameRu" LIKE '%Eiva%';

UPDATE "order_items" SET
  "sku"  = replace("sku", 'EIVA', 'EIYVA'),
  "name" = replace("name", 'Eiva', 'Eiyva')
WHERE "sku" LIKE 'EIVA%' OR "name" LIKE '%Eiva%';
