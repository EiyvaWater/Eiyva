import { getPriceMapFresh, getPricingSettingsFresh } from "@/lib/catalog/fresh";
import { priceCart, type CartLine } from "@/lib/pricing";

/**
 * Сума замовлення за поточними цінами в базі — так само, як рахує сервер.
 * Ціни змінюються в адмінці, тож тести не покладаються на числа-заглушки з seed.
 */
export async function currentTotalKop(lines: CartLine[], returnBottles = 0): Promise<number> {
  const [prices, settings] = await Promise.all([getPriceMapFresh(), getPricingSettingsFresh()]);
  return priceCart(lines, prices, { returnBottles }, settings).totalKop;
}
