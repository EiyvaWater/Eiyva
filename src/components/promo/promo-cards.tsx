import Link from "next/link";
import { getDictionary } from "@/i18n/dictionary";
import { format } from "@/i18n/config";
import { getPricingSettings, getProducts } from "@/lib/catalog";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format";
import { PROMO, starterOffer, type PromoCode } from "@/lib/pricing";
import { localizePath, routes } from "@/lib/routes";
import { buttonClass } from "@/components/ui/button";
import { PromoAddButton } from "./promo-add-button";

export type PromoCard = {
  code: PromoCode;
  badge: string;
  title: string;
  text: string;
  price?: string;
  oldPrice?: string;
  saving?: string;
  terms: string;
  /** Для сторінки «Акції»: короткий опис і склад набору */
  short: string;
  rows?: Array<{ label: string; price: string }>;
  items?: Array<{ sku: string; qty: number }>;
  button?: string;
};

/** Картки акцій, що діють зараз: увімкнені в налаштуваннях, із сумами за поточними цінами каталогу. */
export async function getPromoCards(only?: readonly PromoCode[]): Promise<PromoCard[]> {
  const [{ locale, t }, products, { promos }] = await Promise.all([
    getDictionary(),
    getProducts(),
    getPricingSettings(),
  ]);
  const p = t.promos;
  const money = (kop: number) => formatMoney(kop, locale);
  const water = products.find((x) => x.sku === PROMO.waterSku);
  const pump = products.find((x) => x.sku === PROMO.starter.pumpSku);
  if (!water) return [];

  const cards: PromoCard[] = [];
  const starter = starterOffer(water.priceKop, pump?.priceKop);
  if (promos.starter && starter && pump)
    cards.push({
      code: "STARTER",
      ...p.starter,
      badge: format(p.starter.badge, { amount: money(starter.discountKop) }),
      price: money(PROMO.starter.priceKop),
      oldPrice: money(starter.regularKop),
      saving: format(p.saving, { amount: money(starter.discountKop) }),
      terms: format(p.starter.terms, { deposit: money(water.depositKop) }),
      rows: [
        { label: p.starter.parts[0]!, price: money(water.priceKop * PROMO.starter.bottles) },
        { label: p.starter.parts[1]!, price: money(pump.priceKop) },
      ],
      items: [
        { sku: PROMO.waterSku, qty: PROMO.starter.bottles },
        { sku: PROMO.starter.pumpSku, qty: 1 },
      ],
    });
  if (promos.pack)
    cards.push({
      code: "PACK",
      ...p.pack,
      price: money(water.priceKop * (PROMO.packSize - 1)),
      oldPrice: money(water.priceKop * PROMO.packSize),
      terms: format(p.pack.terms, { deposit: money(water.depositKop) }),
      items: [{ sku: PROMO.waterSku, qty: PROMO.packSize }],
    });
  return only ? cards.filter((c) => only.includes(c.code)) : cards;
}

export async function PromoCards({
  only,
  heading = "h3",
  className,
}: {
  only?: readonly PromoCode[];
  heading?: "h2" | "h3";
  className?: string;
}) {
  const [{ locale, t }, cards] = await Promise.all([getDictionary(), getPromoCards(only)]);
  if (cards.length === 0) return null;
  const Heading = heading;
  return (
    <ul
      className={cn(
        "grid gap-4 lg:gap-6",
        cards.length > 1 && "md:grid-cols-2",
        cards.length > 2 && "lg:grid-cols-3",
        className,
      )}
    >
      {cards.map((card) => (
        <li key={card.code} className="flex min-w-0 flex-col rounded-block bg-surface p-6 shadow-soft">
          <span className="inline-flex min-h-8 w-fit items-center rounded-full bg-primary/10 px-3 text-sm font-semibold text-link">
            {card.badge}
          </span>
          <Heading className="mt-4 text-h3">{card.title}</Heading>
          <p className="mt-2 text-fg-muted">{card.text}</p>
          {card.price ? (
            <p className="mt-4 flex flex-wrap items-baseline gap-x-3">
              <span className="text-[2rem] leading-none font-semibold tracking-[-0.02em] tabular">
                {card.price}
              </span>
              <span className="text-fg-muted">
                <span className="sr-only">{t.promos.insteadOf} </span>
                <s className="tabular">{card.oldPrice}</s>
              </span>
            </p>
          ) : null}
          <p className="mt-3 mb-5 text-sm text-fg-muted">{card.terms}</p>
          <div className="mt-auto">
            {card.items && card.button ? (
              <PromoAddButton items={card.items} label={card.button} />
            ) : (
              <Link
                href={localizePath(locale, `${routes.catalog}/eiyva-19-l`)}
                className={buttonClass({ variant: "secondary", fullWidth: true })}
              >
                {t.promos.order}
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
