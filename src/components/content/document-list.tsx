import type { Messages } from "@/i18n/messages/uk";
import type { DocumentLink } from "@/lib/content";
import { Icon } from "@/components/ui/icon";

const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} МБ`
    : `${Math.ceil(bytes / 1024)} КБ`;

/** Список документів якості (відкриваються в новій вкладці). */
export function DocumentList({ docs, t }: { docs: DocumentLink[]; t: Messages["content"]["about"] }) {
  return (
    <section id="documents" aria-labelledby="documents-title" className="mt-16 scroll-mt-28 lg:mt-24">
      <h2 id="documents-title" className="text-h2">
        {t.documentsTitle}
      </h2>
      <p className="mt-3 max-w-2xl text-fg-muted">{docs.length ? t.documentsIntro : t.documentsEmpty}</p>
      {docs.length ? (
        <ul className="mt-8 grid gap-3 md:grid-cols-2 lg:gap-4">
          {docs.map((d) => (
            <li key={d.id}>
              <a
                href={d.href}
                target="_blank"
                rel="noopener"
                className="flex min-h-20 items-center gap-4 rounded-block bg-surface p-5 shadow-soft transition-shadow hover:shadow-lift focus-visible:outline-2"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface-2 text-link">
                  <Icon name="document" className="size-6" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-fg">{d.title}</span>
                  <span className="mt-0.5 block text-sm text-fg-muted">
                    {d.mimeType === "application/pdf" ? t.file.pdf : t.file.image} · {sizeLabel(d.size)}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
