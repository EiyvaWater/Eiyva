import type { Messages } from "@/i18n/messages/uk";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/**
 * Сцена 1 — поверхня океану.
 * Фон, лінія води й айсберг малюються спільним контейнером .scene (див. page.tsx),
 * щоб підводна частина айсберга продовжувалась у наступну секцію.
 */
export function Hero({ t }: { t: Messages["hero"] }) {
  return (
    <section id="hero" aria-labelledby="hero-title" className="relative flex min-h-(--hero-h) flex-col">
      <div className="container-page flex flex-1 flex-col pt-8 lg:pt-16">
        <h1 id="hero-title">
          <span className="block max-w-[12ch] text-display text-fg">{t.title}</span>
          <span className="mt-4 block max-w-[34ch] text-lead font-medium tracking-normal text-link lg:max-w-none lg:whitespace-nowrap">
            {t.subtitle}
          </span>
        </h1>

        {/* Нижня частина — над водою, у зоні великого пальця */}
        <div className="hero-copy mt-auto pt-10 pb-8 text-foam lg:max-w-[36ch] lg:pb-14">
          {/* На телефоні й планшеті айсберг по центру екрана, тож абзац показуємо лише на десктопі (там айсберг праворуч) */}
          <p className="hidden max-w-[34ch] text-lead text-foam/90 lg:block">{t.lead}</p>
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center sm:gap-5 lg:mt-6 lg:items-start">
            <ButtonLink href="#order" variant="inverse" size="lg" className="w-full sm:w-auto">
              {t.cta}
            </ButtonLink>
            <a
              href="#order"
              className="hero-skip inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium whitespace-nowrap text-foam/90 underline-offset-4 hover:underline"
            >
              {t.skip}
              <Icon name="arrowDown" className="size-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
