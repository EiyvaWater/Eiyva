import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

const base =
  "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color,transform] " +
  "duration-150 ease-out-soft active:scale-[0.94] hover:bg-fg/5";

/** Кнопка-іконка 44×44. label обов'язковий — його читає скрінрідер. */
export function IconButton({
  icon,
  label,
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "aria-label"> & { icon: IconName; label: string }) {
  return (
    <button type={type} aria-label={label} className={cn(base, className)} {...props}>
      <Icon name={icon} />
    </button>
  );
}

export function IconLink({
  icon,
  label,
  className,
  children,
  ...props
}: Omit<ComponentProps<"a">, "aria-label"> & { icon: IconName; label: string }) {
  return (
    <a aria-label={label} className={cn(base, className)} {...props}>
      <Icon name={icon} />
      {children}
    </a>
  );
}
