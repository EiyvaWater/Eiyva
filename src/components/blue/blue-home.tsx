import type { CSSProperties } from "react";
import type { Messages } from "@/i18n/messages/uk";
import { ScrollSequence } from "@/components/motion/scroll-sequence";

/*
 * Блоки нової головної (дизайн «BLUEPRINT / From the depth», src/styles/blue.css).
 * Усі тексти — зі словника, факти — лише наявні дані (t.quality, t.landing); серверні компоненти.
 * Рух: ScrollSequence (сцени), MotionLayer (data-split, data-count, data-scrub, data-magnet).
 */

type M = Messages["motionHome"];

/** Розділи «Чистота / Баланс / Поруч»: одна закріплена сцена, тексти змінюються за прокруткою. */
export function ChaptersScene({ m, skipHref }: { m: M; skipHref: string }) {
  const total = String(m.chapters.length).padStart(2, "0");
  return (
    <ScrollSequence scene="chapters" screens={3} labelledBy="chapters-title" skip={{ href: skipHref, label: m.skipToOrder }}>
      <h2 id="chapters-title" className="bx-eyebrow">
        {m.chaptersLabel}
      </h2>
      <div className="bx-seq-steps">
        {m.chapters.map((c, i) => (
          <article key={c.word} data-seq-step="" className="bx-chapter">
            <p className="bx-chapter-meta tabular">
              <span>{String(i + 1).padStart(2, "0")}</span>
              <span aria-hidden="true" className="bx-chapter-rule" />
              <span>{total}</span>
            </p>
            <p className="bx-chapter-word">{c.word}</p>
            <h3 className="bx-h3 mt-4">{c.title}</h3>
            <p className="bx-lead mt-3 max-w-[34ch] text-(--bx-scene-muted)">{c.text}</p>
          </article>
        ))}
      </div>
    </ScrollSequence>
  );
}

/** Склад води: скляні картки з числами, що «дораховуються». */
export function CompositionSection({
  m,
  q,
  docsHref,
}: {
  m: M;
  q: Messages["quality"];
  docsHref: string;
}) {
  return (
    <section aria-labelledby="composition-title" className="bx-section bx-compo">
      <div className="container-page">
        <p className="bx-eyebrow text-accent">{m.compositionKicker}</p>
        <h2 id="composition-title" data-split="" className="bx-h2 mt-4 max-w-[16ch]">
          {q.compositionTitle}
        </h2>
        <p className="bx-lead mt-5 max-w-xl text-fg-muted">{q.compositionNote}</p>

        <ul className="bx-compo-grid mt-10 lg:mt-14">
          {q.composition.map((row, i) => (
            <li key={row.name} className="bx-glass bx-compo-card" style={{ "--i": i } as CSSProperties}>
              <span className="bx-compo-value tabular">
                <span data-count="">{row.value}</span>
                <small> {m.compositionUnit}</small>
              </span>
              <span className="bx-compo-name">{row.name}</span>
            </li>
          ))}
        </ul>

        <p className="mt-8 max-w-2xl text-[0.9375rem] leading-relaxed text-fg-muted">{q.documentsText}</p>
        <a href={docsHref} className="bx-link mt-4">
          {m.compositionDocs}
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}

/** Як це працює: три кроки, великі номери ростуть разом із прокруткою. */
export function HowSection({ m, l, orderHref }: { m: M; l: Messages["landing"]; orderHref: string }) {
  return (
    <section aria-labelledby="how-title" className="bx-section bx-how">
      <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <p className="bx-eyebrow text-accent">{m.stepsKicker}</p>
          <h2 id="how-title" data-split="" className="bx-h2 mt-4">
            {l.stepsTitle}
          </h2>
          <p className="bx-lead mt-5 max-w-md text-fg-muted">{l.stepsIntro}</p>
          <a href={orderHref} data-magnet="" className="bx-btn bx-btn--glow bx-btn--lg mt-8">
            {l.stepsCta}
          </a>
        </div>
        <ol className="bx-how-list">
          {l.steps.map((step, i) => (
            <li key={step.title} className="bx-how-step">
              <span aria-hidden="true" data-scrub="" className="bx-how-num tabular">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <h3 className="bx-h3">{step.title}</h3>
                <p className="mt-2 max-w-[40ch] leading-relaxed text-fg-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Фінальний заклик: нічна (глибока) сцена з кнопкою, що тягнеться за курсором. */
export function ClosingScene({ m, orderHref }: { m: M; orderHref: string }) {
  return (
    <ScrollSequence
      scene="closing"
      screens={1}
      labelledBy="closing-title"
      className="bx-closing"
    >
      <div className="mx-auto max-w-4xl text-center">
        <h2 id="closing-title" data-split="" className="bx-display">
          {m.closingTitle}
        </h2>
        <a href={orderHref} data-magnet="" className="bx-btn bx-btn--glow bx-btn--lg mt-10">
          {m.closingCta}
        </a>
      </div>
    </ScrollSequence>
  );
}
