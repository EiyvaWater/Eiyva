"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

// Тексти сторінок («Про нас», «Контакти», правила) редагуються в коді, не тут.
const TABS = [
  { href: "/admin/content/promotions", label: "Акції" },
  { href: "/admin/content/documents", label: "Документи" },
  { href: "/admin/content/announcement", label: "Оголошення" },
  { href: "/admin/content/articles", label: "Статті" },
  { href: "/admin/content/seo", label: "SEO" },
];

export function ContentTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Розділи контенту"
      className="-mx-1 mb-6 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
    >
      <ul className="flex gap-1 border-b border-line">
        {TABS.map((t) => {
          const active = pathname.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex h-11 items-center border-b-2 px-3 text-[0.9375rem] font-medium whitespace-nowrap",
                  active ? "border-primary text-fg" : "border-transparent text-fg-muted hover:text-fg",
                )}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
