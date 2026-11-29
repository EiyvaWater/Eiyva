"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { buttonClass } from "@/components/ui/button";

/**
 * Кнопка «Замовити воду» в шапці. Веде до блоку замовлення (#order) на головній.
 * Якщо ми вже на головній — плавно прокручує до блоку щоразу, навіть коли в адресі вже є #order
 * (звичайне посилання з тим самим якорем у такому разі нічого не робить).
 * З інших сторінок — звичайний перехід на головну до блоку замовлення.
 */
export function OrderLink({
  href,
  className,
  children,
  size,
  fullWidth,
  onClick: onAfter,
}: {
  href: string;
  className?: string;
  children: ReactNode;
  size?: "md" | "lg";
  fullWidth?: boolean;
  /** Додатково після натискання (напр. закрити мобільне меню) */
  onClick?: () => void;
}) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const url = new URL(href, window.location.href);
    const target = document.getElementById(url.hash.slice(1) || "order");
    if (target && url.pathname === window.location.pathname) {
      e.preventDefault();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      window.history.replaceState(null, "", url.hash);
    }
    onAfter?.();
  };
  return (
    <Link href={href} onClick={onClick} className={buttonClass({ size, fullWidth, className })}>
      {children}
    </Link>
  );
}
