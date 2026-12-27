-- Сума замовлення тепер враховує знижку за акцією
ALTER TABLE "orders" DROP CONSTRAINT "orders_total_sum";
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_total_sum"
    CHECK ("totalKop" = "goodsKop" - "discountKop" + "depositKop" + "deliveryKop"),
  -- знижка не більша за товари й буває лише разом з акцією; подарунковий бутель — лише за накопичення
  ADD CONSTRAINT "orders_promo_valid"
    CHECK (
      "discountKop" >= 0 AND "discountKop" <= "goodsKop"
      AND ("promo" IS NOT NULL) = ("discountKop" > 0)
      AND ("promo" IS NULL OR "promo" IN ('STARTER', 'PACK', 'LOYALTY'))
      AND "giftBottles" >= 0
      AND ("giftBottles" = 0 OR "promo" IS NOT DISTINCT FROM 'LOYALTY')
    );
