-- Знижка за акцією: знімок у замовленні (яка акція, скільки знижки, скільки подарункових бутлів за накопичення)
ALTER TABLE "orders" ADD COLUMN     "discountKop" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "giftBottles" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "promo" VARCHAR(20);
