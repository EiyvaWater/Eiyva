import Link from "next/link";
import { cn } from "@/lib/cn";

/** Тимчасовий логотип: знак-айсберг з лінією води + назва. Замінимо на фірмовий SVG. */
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
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-8 shrink-0">
        <path d="M5 19 L12 11 L15 13 L19 6 L27 19 Z" fill="#cfe5ef" />
        <path d="M12 11 L15 13 L19 6 L17 19 L9 19 Z" fill="#ffffff" />
        <path d="M5 19 L27 19 L24 24 L16 28 L9 25 Z" fill="#1673b0" opacity="0.9" />
        <path d="M2.5 19 H29.5" stroke="#0f5e94" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="text-[1.3125rem] font-semibold tracking-[-0.02em]">{name}</span>
    </Link>
  );
}
