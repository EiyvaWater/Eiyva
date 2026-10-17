import type { Metadata, Viewport } from "next";
import { Onest } from "next/font/google";
import "../globals.css";

const onest = Onest({ subsets: ["latin", "cyrillic"], variable: "--font-onest", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Адмінка", template: "%s — Eiyva Адмінка" },
  // службовий розділ: не індексувати, не передавати адресу іншим сайтам
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

/**
 * Адмінка повністю динамічна (кожен запит перевіряє вхід співробітника), тож миттєві переходи
 * зі статичним каркасом тут не потрібні — дозволяємо сторінкам чекати на перевірку доступу.
 */
export const instant = false;

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f9fb" };

/** Окремий кореневий макет адмінки: без шапки сайту, кошика й живої води; лише українською, світла тема. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" data-theme="light" className={onest.variable}>
      <body className="bg-page text-fg">{children}</body>
    </html>
  );
}
