"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { IconLink } from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";

/**
 * Липка панель «Замовити воду» + телефон (лише на телефонах).
 * На головній з'являється, коли перший екран прокручено, і ховається біля блоку замовлення.
 * На інших сторінках видна одразу.
 * Поки людина вводить текст (відкрита клавіатура), панель ховається, щоб не закривати поле.
 * Відступи враховують «вирізи» екрана iPhone (safe-area) знизу й з боків.
 */
export function StickyOrderBar({
  orderHref,
  phoneHref,
  labels,
}: {
  orderHref: string;
  phoneHref: string;
  labels: { order: string; call: string };
}) {
  const [visible, setVisible] = useState(false);
  const [typing, setTyping] = useState(false);
  // Шапка й підвал не перемонтовуються між сторінками, тож перевіряємо заново після кожного переходу.
  const pathname = usePathname();

  useEffect(() => {
    const hero = document.getElementById("hero");
    const order = document.getElementById("order");
    if (!hero) {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }

    let heroInView = true;
    let orderInView = false;
    const update = () => setVisible(!heroInView && !orderInView);

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) heroInView = entry.isIntersecting;
        if (entry.target === order) orderInView = entry.isIntersecting;
      }
      update();
    });
    observer.observe(hero);
    if (order) observer.observe(order);
    return () => observer.disconnect();
  }, [pathname]);

  // клавіатура: фокус у текстовому полі → ховаємо панель
  useEffect(() => {
    const isTextField = (el: EventTarget | null) =>
      el instanceof HTMLTextAreaElement ||
      el instanceof HTMLSelectElement ||
      (el instanceof HTMLInputElement &&
        !["button", "submit", "reset", "checkbox", "radio", "range", "color", "file"].includes(el.type));
    const onIn = (e: FocusEvent) => setTyping(isTextField(e.target));
    const onOut = (e: FocusEvent) => {
      if (!isTextField(e.relatedTarget)) setTyping(false);
    };
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);

  const shown = visible && !typing;

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t border-line/60 bg-page/85 backdrop-blur-md md:hidden",
        "pt-3 pr-[max(16px,env(safe-area-inset-right))] pb-[max(12px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))]",
        "transition-transform duration-300 ease-out-soft",
        shown ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
      aria-hidden={shown ? undefined : true}
      inert={!shown}
    >
      <div className="flex items-center gap-3">
        <IconLink
          href={phoneHref}
          icon="phone"
          label={labels.call}
          className="size-12 bg-surface text-link ring-1 ring-inset ring-line"
        />
        <ButtonLink href={orderHref} fullWidth>
          {labels.order}
        </ButtonLink>
      </div>
    </div>
  );
}
