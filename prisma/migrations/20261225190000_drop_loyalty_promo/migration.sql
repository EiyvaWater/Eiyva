-- Акцію «кожен 11-й бутель» скасовано ще до запуску: достатньо «5 + 1»
ALTER TABLE "orders" DROP CONSTRAINT "orders_promo_valid";
ALTER TABLE "orders" DROP COLUMN "giftBottles";
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_promo_valid"
    CHECK (
      "discountKop" >= 0 AND "discountKop" <= "goodsKop"
      AND ("promo" IS NOT NULL) = ("discountKop" > 0)
      AND ("promo" IS NULL OR "promo" IN ('STARTER', 'PACK'))
    );
