import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionary";
import { localizePath, routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { THEME_COLORS, themeInitScript } from "@/lib/theme";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { StickyOrderBar } from "@/components/layout/sticky-order-bar";
import { ThemeSync } from "@/components/layout/theme-sync";
import { WebVitals } from "@/components/layout/web-vitals";
import { CartProvider } from "@/components/cart/cart-provider";
import { getCartSnapshot, getPricingSettings } from "@/lib/catalog";
import "../globals.css";
import "@/styles/glass.css";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // за замовчуванням світла тема; при темній скрипт теми сам перемикає колір панелі браузера
  themeColor: THEME_COLORS.light,
};

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getDictionary();
  return {
    metadataBase: new URL(site.url),
    title: { default: t.meta.homeTitle, template: `%s — ${t.brand.name}` },
    description: t.meta.homeDescription,
    applicationName: t.brand.name,
    // До запуску сайт закритий від індексації (SITE_INDEXING=true — відкрити).
    robots: site.indexing ? undefined : { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: t.brand.name,
      locale: locale === "uk" ? "uk_UA" : "ru_UA",
    },
    formatDetection: { telephone: false },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const { locale, t } = await getDictionary();
  const isDev = process.env.NODE_ENV === "development";
  const [cartProducts, pricingSettings] = await Promise.all([getCartSnapshot(locale), getPricingSettings()]);

  return (
    // suppressHydrationWarning: атрибут data-theme ставить скрипт до гідратації React.
    <html lang={locale} className={inter.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={isDev ? "dev-placeholders" : undefined}>
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-primary px-5 py-3 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {t.header.skipToContent}
        </a>
        <WebVitals />
        <ThemeSync />
        <CartProvider products={cartProducts} settings={pricingSettings}>
          <AnnouncementBar locale={locale} moreLabel={t.content.announcementMore} tagline={t.brand.tagline} />
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
          <StickyOrderBar
            orderHref={`${localizePath(locale, routes.home)}#order`}
            phoneHref={site.phone.href}
            checkoutHref={localizePath(locale, routes.checkout)}
            locale={locale}
            labels={t.stickyBar}
          />
        </CartProvider>
      </body>
    </html>
  );
}
