"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

/** Меню адмінки: на телефоні — горизонтальна стрічка, на комп'ютері — колонка зліва. */
export function AdminNav({ items }: { items: Array<{ href: string; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Розділи адмінки" className="overflow-x-auto px-2 pb-2 [scrollbar-width:none] lg:px-3">
      <ul className="flex gap-1 lg:flex-col">
        {items.map((item) => {
          const active = item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center rounded-field px-3 text-[0.9375rem] font-medium whitespace-nowrap transition-colors",
                  active ? "bg-primary text-on-primary" : "text-fg-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
