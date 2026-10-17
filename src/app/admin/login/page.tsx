import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getStaff } from "@/lib/admin/auth";
import { homeFor } from "@/lib/admin/permissions";
import { AdminLoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Вхід" };

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-10">
      <Suspense fallback={<AdminLoginForm />}>
        <AlreadySignedIn />
      </Suspense>
    </main>
  );
}

/** Хто вже увійшов — одразу на свою головну, без повторного входу. */
async function AlreadySignedIn() {
  const staff = await getStaff();
  if (staff) redirect(homeFor(staff.role));
  return <AdminLoginForm />;
}
