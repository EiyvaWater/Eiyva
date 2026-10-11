import type React from "react";
import type { Messages } from "@/i18n/messages/uk";
import { DepthMark } from "./depth-mark";

/** Сцена 2 — перше занурення: звідки вода. */
export function StorySection({ t }: { t: Messages["story"] }) {
  return (
    <section aria-labelledby="story-title" className="relative text-foam">
      <div className="container-page py-20 lg:grid lg:grid-cols-12 lg:py-36">
        <div className="lg:col-span-7 lg:col-start-2">
          <DepthMark value={t.depth} className="text-turquoise-400" />
          <h2 id="story-title" data-reveal="" className="mt-6 max-w-[16ch] text-h2">
            {t.title}
          </h2>
          <div
            className="mt-8 grid max-w-[60ch] gap-5 text-lead text-foam-muted"
            data-placeholder=""
            data-reveal=""
            style={{ "--i": 1 } as React.CSSProperties}
          >
            {t.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
