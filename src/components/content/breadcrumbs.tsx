import Link from "next/link";
import { site } from "@/lib/site";
import { Icon } from "@/components/ui/icon";
import { JsonLd } from "@/components/seo/json-ld";

/** «Хлібні крихти»: видимий шлях + BreadcrumbList для Google. Останній пункт — поточна сторінка (без посилання). */
export function Breadcrumbs({ items }: { items: Array<{ label: string; href: string }> }) {
  return (
    <>
      <nav aria-label="Breadcrumbs" className="text-sm text-fg-muted">
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
          {items.map((item, i) => {
            const last = i === items.length - 1;
            return (
              <li key={item.href} className="flex min-w-0 items-center gap-1.5">
                {i > 0 ? (
                  <Icon name="chevronLeft" className="size-3.5 shrink-0 rotate-180 text-fg-subtle" />
                ) : null}
                {last ? (
                  <span aria-current="page" className="truncate text-fg-subtle">
                    {item.label}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className="-my-3 inline-flex min-h-11 items-center font-medium text-link hover:underline"
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: items.map((item, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: item.label,
            item: new URL(item.href, site.url).toString(),
          })),
        }}
      />
    </>
  );
}
