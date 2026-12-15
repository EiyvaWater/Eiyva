"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Рядок таблиці, що відкриває сторінку кліком у будь-якому місці.
 * Для клавіатури й читачів екрана в рядку лишається звичайне посилання (номер замовлення).
 * Клік по самому посиланню, виділення тексту чи клік із Cmd/Ctrl — працюють як звичайно.
 */
export function RowLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <tr
      className={className}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button, input, select, textarea")) return;
        if (window.getSelection()?.toString()) return;
        if (e.metaKey || e.ctrlKey) {
          window.open(href, "_blank", "noopener");
          return;
        }
        router.push(href);
      }}
    >
      {children}
    </tr>
  );
}
