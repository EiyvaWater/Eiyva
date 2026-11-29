import type { Messages } from "@/i18n/messages/uk";
import { ScrollFilm, type FilmSet } from "@/components/motion/scroll-film";

/**
 * Перший екран + розділи головної поверх «фільму» з реальним бутлем (сцени Higgsfield A1–A4):
 * A1 — бутель над морем на світанку занурюється; A2 — під водою повертається етикеткою; A3 — наїзд на етикетку;
 * A4 — підйом і вихід на поверхню (світлий кадр перед блоком замовлення).
 * Кадри: public/media/film/{desktop,mobile}/0001.webp… (scripts/film/extract — див. docs/progress.md).
 */
export const FILM: { desktop: FilmSet; mobile: FilmSet } = {
  desktop: { dir: "/media/film/desktop", count: 382, poster: "/media/film/desktop/0001.webp" },
  mobile: { dir: "/media/film/mobile", count: 382, poster: "/media/film/mobile/0001.webp" },
};

type Spec = { label: string; value: string; unit: string };

export function FilmHome({
  m,
  spec,
  soonest,
  orderHref,
  ctaLabel,
  film,
}: {
  m: Messages["motionHome"];
  spec: Spec;
  soonest: string;
  orderHref: string;
  ctaLabel: string;
  film: { desktop: FilmSet; mobile: FilmSet };
}) {
  const [purity, balance, nearby] = m.chapters;
  const total = String(m.chapters.length).padStart(2, "0");
  const chapter = (c: (typeof m.chapters)[number], i: number, side: "left" | "right") => (
    <section key={c.word} aria-labelledby={`film-ch-${i}`} className="bx-film-chapter">
      <div className="container-page">
        <div data-film-reveal="" className={side === "right" ? "bx-film-card--right max-w-[34rem]" : "max-w-[34rem]"}>
          <p className="bx-eyebrow tabular">
            {String(i + 1).padStart(2, "0")} / {total} · {m.chaptersLabel}
          </p>
          <p aria-hidden="true" className="bx-film-word mt-4">
            {c.word}
          </p>
          <div className="bx-glass bx-glass--scene bx-film-card mt-6">
            <h2 id={`film-ch-${i}`} className="bx-h3">
              {c.title}
            </h2>
            <p className="bx-lead mt-3 text-(--bx-scene-muted)">{c.text}</p>
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <ScrollFilm desktop={film.desktop} mobile={film.mobile} className="bx-film--top">
      <section aria-labelledby="film-title" className="bx-film-chapter bx-film-chapter--hero">
        <div className="container-page">
          <p className="bx-eyebrow">{m.heroKicker}</p>
          <h1 id="film-title" className="bx-display mt-4">
            {m.heroTitle}
          </h1>
          <p className="bx-lead mx-auto mt-4 max-w-xl text-(--bx-scene-muted)">{m.heroLead}</p>
        </div>
        <div className="container-page flex flex-col items-center gap-5">
          <p className="bx-glass bx-glass--scene bx-film-facts">
            <span className="tabular">
              {spec.value} {spec.unit} · {spec.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>{soonest}</span>
          </p>
          <a href={orderHref} data-magnet="" className="bx-btn bx-btn--glow bx-btn--lg">
            {ctaLabel}
          </a>
          <a href={orderHref} className="bx-film-scroll">
            {m.scrollHint}
            <span aria-hidden="true" />
          </a>
        </div>
      </section>
      {purity ? chapter(purity, 0, "right") : null}
      {balance ? chapter(balance, 1, "left") : null}
      {nearby ? chapter(nearby, 2, "right") : null}
      <section aria-label={m.closingTitle} className="bx-film-chapter bx-film-chapter--end">
        <div className="container-page text-center">
          <p data-film-reveal="" className="bx-h2 mx-auto max-w-3xl">
            {m.closingTitle}
          </p>
          <a href={orderHref} data-magnet="" className="bx-btn bx-btn--glow bx-btn--lg mt-8">
            {m.closingCta}
          </a>
        </div>
      </section>
    </ScrollFilm>
  );
}
