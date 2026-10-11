import type React from "react";
import Link from "next/link";
import type { Messages } from "@/i18n/messages/uk";
import { Icon } from "@/components/ui/icon";
import { DepthMark } from "./depth-mark";

/** Сцена 3 — середня глибина: очищення, склад, документи. */
export function QualitySection({ t, documentsHref }: { t: Messages["quality"]; documentsHref: string }) {
  return (
    <section aria-labelledby="quality-title" className="text-foam">
      <div className="container-page py-20 lg:py-36">
        <div className="lg:grid lg:grid-cols-12">
          <div className="lg:col-span-7 lg:col-start-2">
            <DepthMark value={t.depth} className="text-turquoise-400" />
            <h2 id="quality-title" data-reveal="" className="mt-6 max-w-[16ch] text-h2">
              {t.title}
            </h2>
            <p
              data-reveal=""
              style={{ "--i": 1 } as React.CSSProperties}
              className="mt-6 max-w-[48ch] text-lead text-foam-muted"
            >
              {t.intro}
            </p>
          </div>
        </div>

        <div className="mt-16 lg:grid lg:grid-cols-12 lg:gap-6">
          {/* Етапи очищення — справжня послідовність, тому з номерами і лінією-трубою */}
          <div className="lg:col-span-6 lg:col-start-2">
            <h3 className="text-h3">{t.stepsTitle}</h3>
            <div className="relative mt-8" data-placeholder="">
              <span
                aria-hidden="true"
                className="absolute top-3 bottom-3 left-[15px] w-px bg-gradient-to-b from-turquoise-400/70 to-turquoise-400/0"
              />
              <ol className="grid gap-8">
                {t.steps.map((step, index) => (
                  <li
                    key={step.title}
                    data-reveal=""
                    style={{ "--i": index } as React.CSSProperties}
                    className="relative flex gap-5"
                  >
                    <span className="relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-deep-800 text-sm font-semibold text-turquoise-400 ring-1 ring-turquoise-400/50 tabular">
                      {index + 1}
                    </span>
                    <div className="pt-0.5">
                      <p className="text-lg font-semibold">{step.title}</p>
                      <p className="mt-1 text-foam-muted">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="mt-16 grid gap-12 lg:col-span-4 lg:col-start-8 lg:mt-0">
            <div data-reveal="" style={{ "--i": 1 } as React.CSSProperties}>
              <h3 className="text-h3">{t.compositionTitle}</h3>
              <p className="mt-2 text-sm text-foam-muted">{t.compositionNote}</p>
              <dl className="mt-5 grid" data-placeholder="">
                {t.composition.map((row) => (
                  <div
                    key={row.name}
                    className="flex items-baseline justify-between gap-4 border-b border-foam/12 py-3"
                  >
                    <dt className="text-foam-muted">{row.name}</dt>
                    <dd className="font-semibold tabular">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div data-reveal="" style={{ "--i": 2 } as React.CSSProperties}>
              <h3 className="flex items-center gap-3 text-h3">
                <Icon name="shield" className="size-7 text-turquoise-400" />
                {t.documentsTitle}
              </h3>
              <p className="mt-4 text-foam-muted" data-placeholder="">
                {t.documentsText}
              </p>
              <Link
                href={documentsHref}
                className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-turquoise-400 underline-offset-4 hover:underline"
              >
                <Icon name="document" className="size-5" />
                {t.documentsLink}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
