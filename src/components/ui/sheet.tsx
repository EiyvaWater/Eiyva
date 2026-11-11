"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./icon-button";
import "./sheet.css";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
  className?: string;
};

/**
 * Шторка знизу (на мобільному) / панель справа (на lg).
 * Побудована на нативному <dialog>: фокус лишається всередині, Esc закриває, фон неактивний.
 */
export function Sheet({ open, onClose, title, closeLabel, children, className }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      dialog.removeAttribute("data-closing"); // відкрили знову під час закриття
      if (!dialog.open) dialog.showModal();
      return;
    }
    if (!dialog.open) return;
    // Закриття — так само плавно, як відкриття: спершу анімація «вниз/вправо» (sheet.css), потім close()
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dialog.close();
      return;
    }
    dialog.setAttribute("data-closing", "");
    const timer = window.setTimeout(() => {
      dialog.removeAttribute("data-closing");
      if (dialog.open) dialog.close();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onCancel={(event) => {
        // Esc: не закриваємо миттєво, а запускаємо ту саму плавну анімацію
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Клік по затемненому фону (поза вмістом) закриває шторку.
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "sheet m-0 mt-auto max-h-[90svh] w-full max-w-none overflow-y-auto rounded-t-block bg-page p-0 text-fg shadow-lift",
        "lg:mt-0 lg:ml-auto lg:h-svh lg:max-h-none lg:w-[420px] lg:rounded-none lg:rounded-l-block",
        className,
      )}
    >
      <div className="pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-page/95 px-5 pt-3 pb-2 backdrop-blur">
          <span
            aria-hidden="true"
            className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-fg/15 lg:hidden"
          />
          <p className="pt-3 text-lg font-semibold">{title}</p>
          <IconButton icon="close" label={closeLabel} onClick={onClose} className="mt-2" />
        </div>
        <div className="px-5">{children}</div>
      </div>
    </dialog>
  );
}
