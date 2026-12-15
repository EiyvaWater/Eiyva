import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";

/** Логотип: знак (дерево-руки) + назва. */
export function Logo({
  href,
  name,
  label,
  className,
}: {
  href: string;
  name: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className={cn("inline-flex min-h-11 items-center gap-2.5 rounded-md", className)}
    >
      <LogoMark className="size-9" />
      <span className="text-[1.3125rem] font-semibold tracking-[-0.02em]">{name}</span>
    </Link>
  );
}

/** Знак логотипа без назви (шапка, підвал, адмінка). Файл маленький — віддаємо як є, без оптимізатора. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/images/logo-mark-128.v2.webp"
      alt=""
      aria-hidden="true"
      width={128}
      height={128}
      unoptimized
      priority
      className={cn("shrink-0 object-contain", className)}
    />
  );
}
