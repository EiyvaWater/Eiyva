import { Suspense } from "react";
import { Skeleton } from "@/components/ui/badge";
import { AdminNav } from "@/components/admin/nav";
import { LogoMark } from "@/components/layout/logo";
import { requireStaff } from "@/lib/admin/auth";
import { can, type Permission } from "@/lib/admin/permissions";
import { adminLogout } from "../login/actions";

const NAV: Array<{ href: string; label: string; permission: Permission }> = [
  { href: "/admin", label: "Огляд", permission: "dashboard.view" },
  { href: "/admin/orders", label: "Замовлення", permission: "orders.view" },
  { href: "/admin/deliveries", label: "Доставки", permission: "deliveries.view" },
  { href: "/admin/courier", label: "Мої доставки", permission: "courier.own" },
  { href: "/admin/customers", label: "Клієнти", permission: "customers.view" },
  { href: "/admin/products", label: "Товари й ціни", permission: "products.update" },
  { href: "/admin/content", label: "Контент", permission: "content.manage" },
  { href: "/admin/settings", label: "Налаштування", permission: "settings.update" },
  { href: "/admin/staff", label: "Співробітники", permission: "staff.manage" },
  { href: "/admin/audit", label: "Журнал дій", permission: "audit.view" },
];

/** Каркас адмінки: меню за роллю + вміст. Доступ перевіряється тут і ще раз на кожній сторінці та в кожній дії. */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-[60vh] rounded-block" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const items = NAV.filter((i) => can(staff.role, i.permission)).filter(
    // для адміна/менеджера «Мої доставки» в меню не потрібні — у них є «Доставки»
    (i) => !(i.href === "/admin/courier" && staff.role !== "COURIER"),
  );
  const roleLabel = { ADMIN: "Адміністратор", MANAGER: "Менеджер", COURIER: "Курʼєр" }[staff.role];

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur lg:h-svh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:px-5 lg:py-6">
          <div>
            <p className="flex items-center gap-2 font-semibold">
              <LogoMark className="size-7" />
              Eiyva · Адмінка
            </p>
            <p className="text-sm text-fg-muted">
              {staff.name} · {roleLabel}
            </p>
          </div>
          <form action={adminLogout} className="lg:mt-4">
            <button type="submit" className="text-sm font-medium text-link hover:underline">
              Вийти
            </button>
          </form>
        </div>
        <AdminNav items={items.map(({ href, label }) => ({ href, label }))} />
      </aside>
      <main className="min-w-0 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
