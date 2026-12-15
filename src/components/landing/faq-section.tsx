import type React from "react";
import type { Messages } from "@/i18n/messages/uk";
import "./faq-section.css";

type L = Messages["landing"];

/** Невеликий підпис над заголовком секції */
export function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-xs font-extrabold tracking-[0.12em] text-primary uppercase before:h-0.5 before:w-5 before:rounded before:bg-current before:opacity-60">
      {children}
    </p>
  );
}

/** Хвиля м'ятної смуги: два шари, що повільно їдуть у різні боки */
function Waves({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`lw-waves lw-waves--band ${className}`}>
      <span className="lw-wave lw-wave--back" />
      <span className="lw-wave lw-wave--front" />
    </div>
  );
}

export function FaqSection({ t, soonest }: { t: L; soonest: string }) {
  return (
    <section aria-labelledby="faq-title" className="lw-band relative pt-20 pb-16 lg:pt-28 lg:pb-24">
      <Waves className="lw-band-waves" />
      <div className="container-page grid gap-6 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
        <div data-reveal="">
          <Kicker>{t.faqKicker}</Kicker>
          <h2 id="faq-title" className="mt-3 text-h2">
            {t.faqTitle}
          </h2>
          <p className="mt-4 max-w-sm text-[1.0625rem] leading-relaxed text-fg-muted">{t.faqIntro}</p>
        </div>
        <div data-reveal="" className="border-t border-line">
          {t.faq.map((item) => (
            <details key={item.q} className="group border-b border-line">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-4 text-[1.0625rem] font-bold [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-surface text-xl leading-none font-normal text-primary transition-transform duration-300 group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="pb-5 text-[0.9375rem] leading-relaxed text-fg-muted">
                {item.a.replace("{soonest}", soonest)}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
