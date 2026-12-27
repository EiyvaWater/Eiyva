import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { getPricingSettingsFresh, getSameDayRuleFresh } from "@/lib/catalog/fresh";
import { db } from "@/lib/db";
import { SettingsForm } from "@/components/admin/settings-form";
import { Card, PageHeader } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Налаштування" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Налаштування" />
      <Suspense fallback={<Skeleton className="h-64 rounded-block" />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  await requireStaff("settings.update");
  const [pricing, capacity, sameDay] = await Promise.all([
    getPricingSettingsFresh(),
    db.setting.findUnique({ where: { key: "slotCapacity" } }),
    getSameDayRuleFresh(),
  ]);
  return (
    <Card className="max-w-xl">
      <SettingsForm
        initial={{
          deliveryFeeUah: String(pricing.deliveryFeeKop / 100),
          freeFromBottles: String(pricing.freeDeliveryFromBottles),
          slotCapacity: String(Number(capacity?.value ?? 20)),
          sameDayEnabled: sameDay.enabled,
          sameDayCutoff: sameDay.cutoff,
          promos: pricing.promos,
        }}
      />
    </Card>
  );
}
