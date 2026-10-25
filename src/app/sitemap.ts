import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/catalog";
import { isSecondaryVariant } from "@/lib/catalog/variants";
import { getArticles } from "@/lib/content";
import { localizePath, routes } from "@/lib/routes";
import { site } from "@/lib/site";

/**
 * Карта сайту для пошуковиків: усі публічні сторінки обома мовами (з hreflang), товари й статті блогу.
 * Кошик, оформлення, кабінет, сторінки замовлень і адмінка сюди не входять.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, articles] = await Promise.all([getProducts(), getArticles("uk")]);
  const abs = (path: string) => new URL(path, site.url).toString();
  const entry = (
    path: string,
    extra: Omit<MetadataRoute.Sitemap[number], "url" | "alternates"> = {},
  ): MetadataRoute.Sitemap[number] => ({
    url: abs(localizePath("uk", path)),
    alternates: { languages: { uk: abs(localizePath("uk", path)), ru: abs(localizePath("ru", path)) } },
    ...extra,
  });

  const pages: Array<[string, number, MetadataRoute.Sitemap[number]["changeFrequency"]]> = [
    [routes.home, 1, "weekly"],
    [routes.catalog, 0.9, "weekly"],
    [routes.deliveryHome, 0.8, "monthly"],
    [routes.deliveryOffice, 0.8, "monthly"],
    [routes.deliveryPayment, 0.7, "monthly"],
    [routes.zones, 0.7, "monthly"],
    [routes.promotions, 0.6, "weekly"],
    [routes.blog, 0.6, "weekly"],
    [routes.about, 0.5, "monthly"],
    [routes.contacts, 0.5, "monthly"],
    [routes.terms, 0.2, "yearly"],
    [routes.privacy, 0.2, "yearly"],
  ];

  return [
    ...pages.map(([path, priority, changeFrequency]) => entry(path, { priority, changeFrequency })),
    ...products
      .filter((p) => !isSecondaryVariant(p.sku))
      .map((p) => entry(`${routes.catalog}/${p.slug}`, { priority: 0.8, changeFrequency: "weekly" })),
    ...articles.map((a) =>
      entry(`${routes.blog}/${a.slug}`, {
        lastModified: a.publishedAt,
        priority: 0.5,
        changeFrequency: "monthly",
      }),
    ),
  ];
}
