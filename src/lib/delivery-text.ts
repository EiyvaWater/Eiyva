import { format } from "@/i18n/config";
import type { Messages } from "@/i18n/messages/uk";
import type { SameDayRule } from "@/lib/checkout/slots";

/**
 * Тексти про найближчу доставку з урахуванням налаштування «день у день».
 * Повертає значення для плейсхолдерів {short}, {soonest}, {cta}, {dates} у словнику.
 */
export function deliveryTexts(t: Messages["delivery"], rule: SameDayRule) {
  const pick = (sameDay: string, nextDay: string) =>
    rule.enabled ? format(sameDay, { time: rule.cutoff }) : nextDay;
  return {
    short: pick(t.shortSameDay, t.shortNextDay),
    soonest: pick(t.soonestSameDay, t.soonestNextDay),
    cta: pick(t.ctaSameDay, t.ctaNextDay),
    dates: pick(t.datesSameDay, t.datesNextDay),
  };
}
