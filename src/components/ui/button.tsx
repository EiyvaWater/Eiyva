import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "inverse";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap select-none " +
  "transition-[transform,background-color,color,box-shadow] duration-150 ease-out-soft active:scale-[0.97] " +
  "disabled:pointer-events-none disabled:opacity-45";

/** Скляний стиль (src/styles/glass.css): головна — світна бірюза, другорядна — матове скло, inverse — біле скло на темному */
const variants: Record<Variant, string> = {
  primary: "btn-glow",
  secondary: "btn-glass",
  ghost: "text-link hover:bg-surface-2",
  inverse: "btn-glass-inv",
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
  return <button type={type} className={buttonClass({ variant, size, fullWidth, className })} {...props} />;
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
