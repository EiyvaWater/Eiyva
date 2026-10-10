import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "inverse";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap select-none " +
  "transition-[transform,background-color,color,box-shadow] duration-150 ease-out-soft active:scale-[0.97] " +
  "disabled:pointer-events-none disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-on-primary shadow-soft hover:bg-primary-hover",
  secondary: "bg-surface text-link ring-1 ring-inset ring-line hover:bg-surface-2",
  ghost: "text-link hover:bg-surface-2",
  inverse: "bg-ice-0 text-deep-900 shadow-lift hover:bg-ice-100",
};

const sizes: Record<Size, string> = {
  md: "h-12 px-6 text-base",
  lg: "h-14 px-8 text-[1.0625rem]",
};

export function buttonClass({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
} = {}) {
  return cn(base, variants[variant], sizes[size], fullWidth && "w-full", className);
}

type StyleProps = { variant?: Variant; size?: Size; fullWidth?: boolean };

export function Button({
  variant,
  size,
  fullWidth,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & StyleProps) {
  return (
    <button
      type={type}
      className={buttonClass({ variant, size, fullWidth, className })}
      {...props}
    />
  );
}

/** Посилання, що виглядає як кнопка. Для якорів (#order) використовуйте звичайний href. */
export function ButtonLink({
  variant,
  size,
  fullWidth,
  className,
  href,
  children,
  ...props
}: Omit<ComponentProps<"a">, "href"> & StyleProps & { href: string; children: ReactNode }) {
  const classes = buttonClass({ variant, size, fullWidth, className });
  if (href.startsWith("#") || href.startsWith("tel:") || href.startsWith("http")) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes} {...props}>
      {children}
    </Link>
  );
}
