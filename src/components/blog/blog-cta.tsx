import Link from "next/link";
import type { Messages } from "@/i18n/messages/uk";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/** Заклик замовити воду наприкінці блогу і статей. */
export function BlogCta({
  t,
  orderHref,
  catalogHref,
}: {
  t: Messages["content"]["blog"];
  orderHref: string;
  catalogHref: string;
}) {
  return (
    <aside className="relative isolate mt-16 flex flex-col gap-6 overflow-hidden rounded-block bg-gradient-to-br from-deep-800 to-deep-950 p-8 text-ice-0 md:flex-row md:items-center md:justify-between lg:p-10">
      <div
        className="absolute -top-16 -left-10 -z-10 size-56 rounded-full bg-ocean-500/25 blur-3xl"
        aria-hidden="true"
      />
      <div className="flex items-start gap-4">
        <span className="hidden size-12 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 sm:flex">
          <Icon name="drop" className="size-6" />
        </span>
        <div>
          <p className="text-h3">{t.ctaTitle}</p>
          <p className="mt-2 max-w-xl text-ice-100/80">{t.ctaText}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
        <Link href={orderHref} className={buttonClass({ variant: "inverse" })}>
          {t.ctaOrder}
        </Link>
        <Link
          href={catalogHref}
          className={buttonClass({ variant: "ghost", className: "text-ice-0 hover:bg-white/10" })}
        >
          {t.ctaCatalog}
        </Link>
      </div>
    </aside>
  );
}
