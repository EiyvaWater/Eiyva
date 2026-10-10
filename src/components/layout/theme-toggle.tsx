"use client";

import { useSyncExternalStore } from "react";
import { THEME_STORAGE_KEY } from "@/lib/theme";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

type Theme = "light" | "dark";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const getTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const getServerTheme = (): Theme | null => null;

/** Перемикач світлої / темної теми. До гідратації показує нейтральну іконку. */
export function ThemeToggle({
  labels,
  className,
}: {
  labels: { toDark: string; toLight: string };
  className?: string;
}) {
  const theme = useSyncExternalStore<Theme | null>(subscribe, getTheme, getServerTheme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "dark" ? labels.toDark : labels.toLight;

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // Приватний режим браузера — тема просто не запам'ятається.
        }
      }}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full transition-[background-color,transform] duration-150 active:scale-[0.94] hover:bg-fg/5",
        className,
      )}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} className="size-[22px]" />
    </button>
  );
}
