import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "../globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter", display: "swap" });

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

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f7fbf8" };

/** Окремий кореневий макет адмінки: без шапки сайту, кошика й живої води; лише українською, світла тема. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" data-theme="light" className={inter.variable}>
      <body className="bg-page text-fg">{children}</body>
    </html>
  );
}
