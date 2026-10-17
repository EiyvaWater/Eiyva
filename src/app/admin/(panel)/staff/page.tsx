import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { StaffManager } from "@/components/admin/staff-manager";
import { PageHeader, kyivTime, phone } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Співробітники" };

export default function StaffPage() {
  return (
    <>
      <PageHeader title="Співробітники" />
      <Suspense fallback={<Skeleton className="h-96 rounded-block" />}>
        <StaffList />
      </Suspense>
    </>
  );
}

async function StaffList() {
  const me = await requireStaff("staff.manage");
  const staff = await db.staff.findMany({
    where: { deletedAt: null },
    orderBy: [{ isActive: "desc" }, { role: "asc" }, { name: "asc" }],
  });
  return (
    <StaffManager
      meId={me.id}
      staff={staff.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        role: s.role,
        phone: s.phone ? phone(s.phone) : "",
        isActive: s.isActive,
        totpEnabled: s.totpEnabled,
        locked: !!s.lockedUntil && s.lockedUntil > new Date(),
        lastLogin: s.lastLoginAt ? kyivTime(s.lastLoginAt) : "ще не входив",
      }))}
    />
  );
}
