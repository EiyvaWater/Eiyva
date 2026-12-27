import { getDictionary } from "@/i18n/dictionary";
import { getProducts } from "@/lib/catalog";
import { PROMO } from "@/lib/pricing";
import type { PromoCard } from "./promo-cards";
import { StarterStage } from "./bottle-stage";
import { PackChooser } from "./pack-chooser";
import { PromoAddButton } from "./promo-add-button";
import { PromoPrice } from "./promo-price";
import "./promo-scenes.css";

/** Сторінка «Акції»: дві картки: бутлі на однотонному тлі, під ними умови, вибір і ціна. Правила — docs/prompt-promo-page.md. */
export async function PromoScenes({ cards, title }: { cards: PromoCard[]; title: string }) {
  const [{ locale, t }, products] = await Promise.all([getDictionary(), getProducts()]);
  const waterKop = products.find((x) => x.sku === PROMO.waterSku)?.priceKop;
  const heading = (card: PromoCard) => (
    <div>
      <h2 id={`promo-${card.code}`} className="text-h2">
        {card.title}
      </h2>
      <p className="ps-short">{card.short}</p>
    </div>
  );
  return (
    <>
      <h1 className="container-page pt-6 pb-6 text-h1 lg:pt-10 lg:pb-9">{title}</h1>
      <div className="container-page ps" data-count={cards.length}>
        {cards.map((card) => (
          <section
            key={card.code}
            aria-labelledby={`promo-${card.code}`}
            className="ps-field"
            data-promo={card.code}
          >
            {card.code === "PACK" && waterKop !== undefined ? (
              <PackChooser
                waterKop={waterKop}
                locale={locale}
                labels={{ ...t.promos.pack, insteadOf: t.promos.insteadOf, saving: t.promos.saving }}
              >
                {heading(card)}
              </PackChooser>
            ) : (
              <>
                <StarterStage />
                {heading(card)}
                <dl className="ps-rows">
                  {card.rows?.map((row) => (
                    <div key={row.label}>
                      <dt>{row.label}</dt>
                      <dd className="tabular">{row.price}</dd>
                    </div>
                  ))}
                </dl>
                <PromoPrice
                  price={card.price}
                  oldPrice={card.oldPrice}
                  saving={card.saving}
                  insteadOf={t.promos.insteadOf}
                />
                <PromoAddButton items={card.items ?? []} label={card.button ?? ""} />
              </>
            )}
            <p className="ps-terms">{card.terms}</p>
          </section>
        ))}
      </div>
    </>
  );
}
