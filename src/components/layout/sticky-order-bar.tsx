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

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t border-line/60 bg-page/85 backdrop-blur-md md:hidden",
        "px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]",
        "transition-transform duration-300 ease-out-soft",
        visible ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
      aria-hidden={visible ? undefined : true}
      inert={!visible}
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
