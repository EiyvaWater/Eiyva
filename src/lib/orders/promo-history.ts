import type { Prisma } from "@/generated/prisma/client";
import type { PromoHistory } from "@/lib/pricing";

type Client = Pick<Prisma.TransactionClient, "order">;

/** Історія клієнта для акцій: чи це перше замовлення (за телефоном і адресою). */
export async function promoHistory(
  client: Client,
  customerId: string,
  address: { street: string; house: string; apartment: string },
): Promise<PromoHistory> {
  const same = (value: string) => ({ equals: value, mode: "insensitive" as const });
  const earlier = await client.order.count({
    where: {
      status: { not: "CANCELLED" },
      OR: [
        { customerId },
        { street: same(address.street), house: same(address.house), apartment: same(address.apartment) },
      ],
    },
  });
  return { firstOrder: earlier === 0 };
}
