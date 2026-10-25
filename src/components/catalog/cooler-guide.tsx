import type { Messages } from "@/i18n/messages/uk";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/icon";

/** Памʼятка: що означають цифри й літери в назві кулера CLOVER (0,5 / 1,5 / 5, TWB / LWB). */
export function CoolerGuide({ t, className }: { t: Messages["catalog"]["coolerGuide"]; className?: string }) {
  return (
    <aside className={cn("rounded-block bg-surface-2/70 p-5 ring-1 ring-line ring-inset lg:p-6", className)}>
      <p className="flex items-center gap-2 font-semibold">
        <Icon name="document" className="size-5 text-link" />
        {t.title}
      </p>
      <ul className="mt-3 grid gap-2 text-[0.9375rem] text-fg-muted">
        {t.items.map((item) => (
          <li key={item} className="flex gap-2">
            <Icon name="check" className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={2} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
