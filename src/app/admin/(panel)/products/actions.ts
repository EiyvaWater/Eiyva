"use server";

import type { PromoSwitches } from "@/lib/pricing";
import { revalidatePath, updateTag } from "next/cache";
import { isTime, SAME_DAY_KEY } from "@/lib/checkout/slots";
import { audit, requireStaff } from "@/lib/admin/auth";
import { PermissionError } from "@/lib/admin/permissions";
import { CATALOG_TAG } from "@/lib/catalog";
import { db } from "@/lib/db";

type Result = { ok: true } | { ok: false; error: string };

const toKop = (uah: unknown) => {
  const n = Math.round(Number(String(uah).replace(",", ".")) * 100);
  return Number.isFinite(n) && n >= 0 && n <= 100_000_000 ? n : null;
};

/** Ціна, застава й видимість товару. Кожна зміна — у журналі (старе → нове); сайт оновлюється одразу. */
export async function updateProduct(
  sku: string,
  input: { priceUah: string; depositUah: string; isActive: boolean },
): Promise<Result> {
  try {
    const staff = await requireStaff("prices.update", "action");
    const priceKop = toKop(input.priceUah);
    const depositKop = toKop(input.depositUah);
    if (priceKop === null || depositKop === null) return { ok: false, error: "Перевірте суми" };

    const before = await db.product.findUnique({ where: { sku } });
    if (!before) return { ok: false, error: "Товар не знайдено" };
    const changes: Record<string, [unknown, unknown]> = {};
    if (before.priceKop !== priceKop) changes.priceKop = [before.priceKop, priceKop];
    if (before.depositKop !== depositKop) changes.depositKop = [before.depositKop, depositKop];
    if (before.isActive !== input.isActive) changes.isActive = [before.isActive, input.isActive];
    if (Object.keys(changes).length === 0) return { ok: true };

    // ціну задав менеджер — це вже не заглушка
    const placeholder = "priceKop" in changes || "depositKop" in changes ? false : before.placeholder;
    // зміна товару й запис в історію цін — разом або ніяк
    const history = [
      ...("priceKop" in changes
        ? [{ field: "PRICE" as const, oldKop: before.priceKop, newKop: priceKop }]
        : []),
      ...("depositKop" in changes
        ? [{ field: "DEPOSIT" as const, oldKop: before.depositKop, newKop: depositKop }]
        : []),
    ];
    await db.$transaction([
      db.product.update({
        where: { sku },
        data: { priceKop, depositKop, isActive: input.isActive, placeholder },
      }),
      ...(history.length
        ? [
            db.priceChange.createMany({
              data: history.map((h) => ({ ...h, productId: before.id, staffId: staff.id })),
            }),
          ]
        : []),
    ]);
    await audit(staff, "product.update", "product", sku, changes);
    updateTag(CATALOG_TAG);
    revalidatePath("/admin/products");
    revalidatePath("/admin/products/history");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof PermissionError ? "Недостатньо прав" : "Помилка збереження" };
  }
}

/** Налаштування магазину: доставка, поріг безкоштовної (у бутлях), ліміт замовлень на інтервал (лише адміністратор). */
export async function updateSettings(input: {
  deliveryFeeUah: string;
  freeFromBottles: string;
  slotCapacity: string;
  sameDayEnabled: boolean;
  sameDayCutoff: string;
  promos: PromoSwitches;
}): Promise<Result> {
  try {
    const staff = await requireStaff("settings.update", "action");
    const deliveryFeeKop = toKop(input.deliveryFeeUah);
    const freeDeliveryFromBottles = Number(input.freeFromBottles);
    const capacity = Math.trunc(Number(input.slotCapacity));
    if (deliveryFeeKop === null) return { ok: false, error: "Перевірте суму доставки" };
    if (
      !Number.isInteger(freeDeliveryFromBottles) ||
      freeDeliveryFromBottles < 1 ||
      freeDeliveryFromBottles > 99
    )
      return { ok: false, error: "Кількість бутлів — ціле число від 1 до 99" };
    if (!Number.isFinite(capacity) || capacity < 1 || capacity > 500)
      return { ok: false, error: "Ліміт — від 1 до 500" };
    if (!isTime(input.sameDayCutoff)) return { ok: false, error: "Час — у форматі ГГ:ХХ, напр. 14:00" };
    const sameDay = { enabled: input.sameDayEnabled === true, cutoff: input.sameDayCutoff };

    const before = await db.setting.findMany({
      where: { key: { in: ["pricing", "slotCapacity", SAME_DAY_KEY] } },
    });
    const promos: PromoSwitches = {
      starter: input.promos?.starter === true,
      pack: input.promos?.pack === true,
    };
    const pricing = { deliveryFeeKop, freeDeliveryFromBottles, maxQty: 99, promos };
    await db.$transaction([
      db.setting.upsert({
        where: { key: "pricing" },
        create: { key: "pricing", value: pricing },
        update: { value: pricing },
      }),
      db.setting.upsert({
        where: { key: "slotCapacity" },
        create: { key: "slotCapacity", value: capacity },
        update: { value: capacity },
      }),
      db.setting.upsert({
        where: { key: SAME_DAY_KEY },
        create: { key: SAME_DAY_KEY, value: sameDay },
        update: { value: sameDay },
      }),
    ]);
    await audit(staff, "settings.update", "setting", "pricing,slotCapacity,sameDay", {
      before: Object.fromEntries(before.map((s) => [s.key, s.value])),
      after: { pricing, slotCapacity: capacity, sameDay },
    });
    updateTag(CATALOG_TAG);
    revalidatePath("/admin/settings");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof PermissionError ? "Недостатньо прав" : "Помилка збереження" };
  }
}
