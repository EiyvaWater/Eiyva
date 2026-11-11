import type { Messages } from "@/i18n/messages/uk";
import { BenefitsSection } from "@/components/home/benefits-section";
import { DepthGauge } from "@/components/home/dive";
import { QualitySection } from "@/components/home/quality-section";
import { StorySection } from "@/components/home/story-section";
import { WaterFx } from "@/components/home/water-fx";
import "./dive-landing.css";

/**
 * Пробне «занурення» під першим екраном: сторінка з першого екрана (з 3D-бутлем) «пірнає» у воду —
 * лінія води, жива вода (WaterFx), промені, індикатор глибини і підводні блоки зі старої головної
 * («Історія води», «Якість», «Переваги»). Після них — підйом до блоку замовлення.
 * Вмикається/вимикається одним перемикачем HOME_DIVE у app/[lang]/page.tsx.
 */
export function LandingDive({ t, documentsHref }: { t: Messages; documentsHref: string }) {
  return (
    <>
      {/* «Берег» → лінія води → перша глибина */}
      <div className="scene dive-entry relative isolate overflow-clip" data-water-host="">
        <div aria-hidden="true" className="scene-rays pointer-events-none absolute inset-x-0 -z-10" />
        <WaterFx />
        <div aria-hidden="true" className="scene-waterline pointer-events-none absolute inset-x-0 -z-10" />
        <div aria-hidden="true" className="dive-entry__surface" />
        <StorySection t={t.story} />
      </div>
      {/* Глибина: та сама жива вода продовжується під «Якістю» і «Перевагами» */}
      <div className="deep relative isolate overflow-clip" data-water-host="">
        <WaterFx />
        <QualitySection t={t.quality} documentsHref={documentsHref} />
        <BenefitsSection t={t.benefits} />
      </div>
      <DepthGauge label={t.hero.depthLabel} />
    </>
  );
}
