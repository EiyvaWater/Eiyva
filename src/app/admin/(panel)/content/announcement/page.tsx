import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { ANNOUNCEMENT_KEY } from "@/lib/content";
import { announcementSchema, EMPTY_ANNOUNCEMENT } from "@/lib/content/schema";
import { db } from "@/lib/db";
import { AnnouncementForm } from "@/components/admin/content/announcement-form";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Оголошення — Контент" };

export default function AnnouncementPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
      <Form />
    </Suspense>
  );
}

async function Form() {
  await requireStaff("content.manage");
  // свіже значення з бази (не з кешу сайту), щоб форма показувала саме збережене
  const row = await db.setting.findUnique({ where: { key: ANNOUNCEMENT_KEY } });
  const parsed = announcementSchema.safeParse(row?.value);
  return <AnnouncementForm initial={parsed.success ? parsed.data : EMPTY_ANNOUNCEMENT} />;
}
