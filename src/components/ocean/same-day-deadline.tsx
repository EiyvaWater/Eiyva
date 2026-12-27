"use client";

import { useCallback, useSyncExternalStore } from "react";
import { format } from "@/i18n/config";
import {
  DELIVERY_SLOTS,
  kyivDate,
  kyivMinutes,
  sameDayOpen,
  slotsFor,
  type SameDayRule,
} from "@/lib/checkout/slots";

type DeadlineLabels = {
  deadlineToday: string;
  deadlineTomorrow: string;
  leftHours: string;
  leftMinutes: string;
};

const everyHalfMinute = (tick: () => void) => {
  const id = window.setInterval(tick, 30_000);
  return () => window.clearInterval(id);
};

/** Скільки часу лишилось до відсічки «день у день» — або коли найближча доставка. null — сьогодні вже не встигаємо. */
function deadlineText(now: Date, rule: SameDayRule, t: DeadlineLabels): string {
  const firstSlot = `${DELIVERY_SLOTS[0].split("-")[0]}:00`;
  const today = kyivDate(now);
  if (!sameDayOpen(now, rule) || slotsFor(today, now, rule).length === 0) {
    return format(t.deadlineTomorrow, { time: firstSlot });
  }
  const [h, m] = rule.cutoff.split(":").map(Number);
  const left = Math.max(1, h * 60 + m - kyivMinutes(now));
  const hours = Math.floor(left / 60);
  const minutes = left % 60;
  const leftText =
    hours > 0
      ? format(t.leftHours, { h: String(hours), m: String(minutes) })
      : format(t.leftMinutes, { m: String(minutes) });
  return format(t.deadlineToday, { left: leftText });
}

/**
 * Живий дедлайн доставки за київським часом (правило з налаштувань магазину, без вигаданих таймерів).
 * До гідратації — невидима заглушка (fallback тримає місце), далі — точний текст за київським часом, щохвилини.
 */
export function SameDayDeadline({
  rule,
  labels,
  fallback,
  className,
}: {
  rule: SameDayRule;
  labels: DeadlineLabels;
  fallback: string;
  className?: string;
}) {
  // при переході з іншої сторінки текст є вже в першому кадрі; null — лише до гідратації HTML із сервера
  const text = useSyncExternalStore(
    everyHalfMinute,
    useCallback(() => deadlineText(new Date(), rule, labels), [rule, labels]),
    () => null,
  );
  return (
    // до гідратації час ще не відомий (сторінка може бути з кешу) — текст-заглушка лише тримає місце, але невидимий,
    // щоб не показати «сьогодні», коли насправді вже «завтра»
    <span className={text ? className : `${className ?? ""} is-pending`} aria-live="off">
      {text ?? fallback}
    </span>
  );
}
