import { randomBytes, randomInt } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getPriceMapFresh, getPricingSettingsFresh } from "@/lib/catalog/fresh";
import type { CheckoutData } from "@/lib/checkout/schema";
import { kyivDate } from "@/lib/checkout/slots";
import { priceCart, type Quote } from "@/lib/pricing";
import { promoHistory } from "./promo-history";

/**
 * Створення замовлення — одна транзакція в PostgreSQL:
 *  1) повторний запит із тим самим idempotencyKey повертає вже створене замовлення (подвійний клік, повтор мережі);
 *  2) сума рахується заново з цін у базі (браузеру не довіряємо);
 *     разом з акціями: історія клієнта читається після блокування його рядка, тож два одночасні замовлення
 *     не отримають знижку «на перше» двічі;
 *  3) місце в інтервалі доставки бронюється атомарно (двоє клієнтів не «перевищать» ліміт одночасно);
 *  4) клієнт (за телефоном) і адреса — створюються або оновлюються;
 *  5) замовлення + позиції + подія в журналі статусів.
 * Якщо будь-який крок падає — у базі не лишається нічого.
 */

export type CreatedOrder = {
  id: string;
  number: string;
  publicToken: string;
  totalKop: number;
  /** true — це повтор уже створеного замовлення (той самий ключ) */
  duplicate: boolean;
};

export type CreateOrderResult =
  | { ok: true; order: CreatedOrder; quote: Quote | null; items: Array<{ name: string; qty: number }> }
  | { ok: false; reason: "unknownItems" | "slotFull" }
  | { ok: false; reason: "priceChanged"; totalKop: number; note?: PromoNote };

/** Чому сума змінилася через акцію: «Стартовий набір» йому вже не доступний. */
export type PromoNote = "starterUsed";

const DEFAULT_SLOT_CAPACITY = 20;

export async function createOrder(
  data: CheckoutData,
  options: { locale: "uk" | "ru"; now?: Date },
): Promise<CreateOrderResult> {
  const now = options.now ?? new Date();

  const existing = await findByKey(data.idempotencyKey);
  if (existing) return { ok: true, order: existing, quote: null, items: [] };

  const [priceMap, settings, capacitySetting] = await Promise.all([
    getPriceMapFresh(),
    getPricingSettingsFresh(),
    db.setting.findUnique({ where: { key: "slotCapacity" } }),
  ]);
  // те, що бачить браузер: без історії клієнта
  const shown = priceCart(data.lines, priceMap, { returnBottles: data.returnBottles }, settings);
  if (shown.unknownSkus.length > 0 || shown.lines.length === 0) return { ok: false, reason: "unknownItems" };

  const capacity = Number(capacitySetting?.value ?? DEFAULT_SLOT_CAPACITY) || DEFAULT_SLOT_CAPACITY;
  const deliveryDate = new Date(`${data.date}T00:00:00.000Z`);

  try {
    const { order, quote } = await db.$transaction(async (tx) => {
      // клієнт; upsert блокує його рядок до кінця транзакції
      const customer = await tx.customer.upsert({
        where: { phone: data.phone },
        create: { phone: data.phone, name: data.name },
        update: { name: data.name },
      });

      // 2) остаточна сума — з урахуванням історії клієнта
      const history = await promoHistory(tx, customer.id, data);
      const quote = priceCart(data.lines, priceMap, { returnBottles: data.returnBottles, history }, settings);
      if (quote.totalKop !== data.expectedTotalKop) throw new PriceChangedError(quote);

      // 3) бронювання інтервалу: вставка або +1, але лише поки booked < capacity
      const booked = await tx.$queryRaw<Array<{ booked: number }>>`
        INSERT INTO "slot_bookings" ("date", "slot", "booked", "capacity")
        VALUES (${deliveryDate}::date, ${data.slot}, 1, ${capacity})
        ON CONFLICT ("date", "slot") DO UPDATE
          SET "booked" = "slot_bookings"."booked" + 1
          WHERE "slot_bookings"."booked" < "slot_bookings"."capacity"
        RETURNING "booked"`;
      if (booked.length === 0) throw new SlotFullError();

      // 4) адреса
      const addressFields = {
        type: data.customerType === "office" ? ("OFFICE" as const) : ("HOME" as const),
        company: data.company,
        street: data.street,
        house: data.house,
        apartment: data.apartment,
        entrance: data.entrance,
        floor: data.floor,
      };
      const sameAddress = await tx.address.findFirst({
        where: { customerId: customer.id, street: data.street, house: data.house, apartment: data.apartment },
      });
      const address = sameAddress
        ? await tx.address.update({
            where: { id: sameAddress.id },
            data: { ...addressFields, lastUsedAt: now },
          })
        : await tx.address.create({ data: { ...addressFields, customerId: customer.id, lastUsedAt: now } });

      // 5) замовлення
      const order = await tx.order.create({
        data: {
          number: orderNumber(now),
          publicToken: randomBytes(24).toString("base64url"),
          idempotencyKey: data.idempotencyKey,
          customerId: customer.id,
          addressId: address.id,
          locale: options.locale,
          contactName: data.name,
          contactPhone: data.phone,
          customerType: addressFields.type,
          company: data.company,
          street: data.street,
          house: data.house,
          apartment: data.apartment,
          entrance: data.entrance,
          floor: data.floor,
          comment: data.comment,
          deliveryDate,
          slot: data.slot,
          paymentMethod: data.payment === "online" ? "ONLINE" : "CASH",
          goodsKop: quote.goodsKop,
          depositKop: quote.depositKop,
          deliveryKop: quote.deliveryKop,
          totalKop: quote.totalKop,
          discountKop: quote.discountKop,
          promo: quote.promo?.code ?? null,
          returnBottles: quote.returnBottles,
          items: {
            create: quote.lines.map((line) => {
              const product = priceMap.get(line.sku)!;
              return {
                productId: product.productId,
                sku: line.sku,
                name: product.name,
                unitKop: line.unitKop,
                depositKop: line.depositKop,
                qty: line.qty,
                totalKop: line.totalKop,
              };
            }),
          },
          events: { create: { toStatus: "NEW", actor: "customer" } },
        },
        select: { id: true, number: true, publicToken: true, totalKop: true },
      });
      return { order, quote };
    });
    const items = quote.lines.map((l) => ({ name: priceMap.get(l.sku)?.name ?? l.sku, qty: l.qty }));
    return { ok: true, order: { ...order, duplicate: false }, quote, items };
  } catch (error) {
    if (error instanceof PriceChangedError) {
      // Повтор того самого запиту, поки перший ще виконувався: замовлення вже є — віддаємо його.
      const again = await findByKey(data.idempotencyKey);
      if (again) return { ok: true, order: again, quote: null, items: [] };
      const note: PromoNote | undefined =
        shown.promo?.code === "STARTER" && error.quote.promo?.code !== "STARTER" ? "starterUsed" : undefined;
      return {
        ok: false,
        reason: "priceChanged",
        totalKop: error.quote.totalKop,
        ...(note ? { note } : {}),
      };
    }
    if (error instanceof SlotFullError) return { ok: false, reason: "slotFull" };
    // Унікальний ключ уже зайнятий: паралельний повтор того самого запиту встиг першим — віддаємо його замовлення.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const again = await findByKey(data.idempotencyKey);
      if (again) return { ok: true, order: again, quote: null, items: [] };
    }
    throw error;
  }
}

class SlotFullError extends Error {}

class PriceChangedError extends Error {
  readonly quote: Quote;
  constructor(quote: Quote) {
    super("priceChanged");
    this.quote = quote;
  }
}

async function findByKey(key: string): Promise<CreatedOrder | null> {
  const order = await db.order.findUnique({
    where: { idempotencyKey: key },
    select: { id: true, number: true, publicToken: true, totalKop: true },
  });
  return order ? { ...order, duplicate: true } : null;
}

/** EY-261015-4821: дата за Києвом + 4 випадкові цифри (збіг малоймовірний, а якщо станеться — унікальний індекс не пропустить). */
function orderNumber(now: Date): string {
  return `EY-${kyivDate(now).slice(2).replaceAll("-", "")}-${randomInt(1000, 10000)}`;
}

/** Замовлення для сторінки «Дякуємо» — лише за секретним токеном. */
export async function getOrderByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  return db.order.findUnique({
    where: { publicToken: token },
    include: {
      items: { orderBy: { id: "asc" } },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { state: true, providerStatus: true },
      },
    },
  });
}
