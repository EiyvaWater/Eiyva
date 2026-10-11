import type React from "react";
import type { Messages } from "@/i18n/messages/uk";
import { Icon, isIconName } from "@/components/ui/icon";
import { DepthMark } from "./depth-mark";

/** Сцена 4 — глибина: переваги сервісу. */
export function BenefitsSection({ t }: { t: Messages["benefits"] }) {
  return (
    <section aria-labelledby="benefits-title" className="text-foam">
      <div className="container-page py-20 lg:py-36">
        <div className="lg:grid lg:grid-cols-12">
          <div className="lg:col-span-10 lg:col-start-2">
            <DepthMark value={t.depth} className="text-turquoise-400" />
            <h2 id="benefits-title" data-reveal="" className="mt-6 max-w-[16ch] text-h2">
              {t.title}
            </h2>

            <ul className="mt-14 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {t.items.map((item, index) => (
                <li
                  key={item.title}
                  data-reveal=""
                  style={{ "--i": index % 3 } as React.CSSProperties}
                  className="border-t border-foam/12 py-7"
                >
                  {isIconName(item.icon) ? (
                    <Icon name={item.icon} className="size-7 text-turquoise-400" />
                  ) : null}
                  <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 max-w-[34ch] text-foam-muted">{item.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
