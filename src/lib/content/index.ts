import { cacheLife, cacheTag } from "next/cache";
import type { Locale } from "@/i18n/config";
import { kyivDate } from "@/lib/checkout/slots";
import { db } from "@/lib/db";
import { announcementSchema, EMPTY_ANNOUNCEMENT, type Announcement } from "./schema";
import type { SitePageKey } from "./pages";
import { DEFAULT_ARTICLES, type ArticleCover } from "./articles";
import { readingMinutes } from "./markup";

/**
 * Контент сайту з бази: сторінки, статті, акції, документи, SEO, оголошення.
 * Усе кешується з тегом "content"; дії адмінки викликають updateTag("content") — сайт оновлюється одразу.
 * Російський текст порожній → показуємо український (щоб сторінка не була пустою).
 */

export const CONTENT_TAG = "content";

const pick = (uk: string, ru: string, locale: Locale) => (locale === "ru" && ru.trim() ? ru : uk);

export type PageContent = {
  title: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  updatedAt: Date;
};

async function loadSitePage(key: SitePageKey) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("days");
  return db.sitePage.findUnique({ where: { key } });
}

export async function getSitePage(key: SitePageKey, locale: Locale): Promise<PageContent | null> {
  const row = await loadSitePage(key);
  if (!row) return null;
  return {
    title: pick(row.titleUk, row.titleRu, locale),
    body: pick(row.bodyUk, row.bodyRu, locale),
    seoTitle: pick(row.seoTitleUk, row.seoTitleRu, locale),
    seoDescription: pick(row.seoDescriptionUk, row.seoDescriptionRu, locale),
    updatedAt: row.updatedAt,
  };
}

// ───────────── Блог ─────────────

export type ArticleSummary = {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: Date;
  /** Хвилин читання */
  minutes: number;
  /** Іконка обкладинки картки */
  cover: ArticleCover;
};

const COVERS: ArticleCover[] = ["drop", "home", "office", "clock", "tag", "document", "repeat", "shield"];
const coverFor = (slug: string, index: number): ArticleCover =>
  DEFAULT_ARTICLES.find((a) => a.slug === slug)?.cover ?? COVERS[index % COVERS.length];
export type ArticleContent = ArticleSummary & {
  body: string;
  seoTitle: string;
  seoDescription: string;
  updatedAt: Date;
};

async function loadArticles() {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("days");
  return db.article.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    select: {
      slug: true,
      titleUk: true,
      titleRu: true,
      excerptUk: true,
      excerptRu: true,
      bodyUk: true,
      bodyRu: true,
      publishedAt: true,
    },
  });
}

export async function getArticles(locale: Locale): Promise<ArticleSummary[]> {
  return (await loadArticles()).map((a, i) => ({
    slug: a.slug,
    title: pick(a.titleUk, a.titleRu, locale),
    excerpt: pick(a.excerptUk, a.excerptRu, locale),
    publishedAt: a.publishedAt ?? new Date(0),
    minutes: readingMinutes(pick(a.bodyUk, a.bodyRu, locale)),
    cover: coverFor(a.slug, i),
  }));
}

async function loadArticle(slug: string) {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("days");
  return db.article.findFirst({ where: { slug, status: "PUBLISHED" } });
}

export async function getArticle(slug: string, locale: Locale): Promise<ArticleContent | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const a = await loadArticle(slug);
  if (!a) return null;
  const body = pick(a.bodyUk, a.bodyRu, locale);
  return {
    slug: a.slug,
    title: pick(a.titleUk, a.titleRu, locale),
    excerpt: pick(a.excerptUk, a.excerptRu, locale),
    body,
    minutes: readingMinutes(body),
    cover: coverFor(a.slug, 0),
    seoTitle: pick(a.seoTitleUk, a.seoTitleRu, locale),
    seoDescription: pick(a.seoDescriptionUk, a.seoDescriptionRu, locale),
    publishedAt: a.publishedAt ?? new Date(0),
    updatedAt: a.updatedAt,
  };
}

// ───────────── Акції ─────────────

export type PromotionCard = { id: number; title: string; text: string; badge: string; endsOn: string | null };

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Активні акції, що діють сьогодні за Києвом. Кеш на годину — акція зникає не пізніше ніж за годину після кінця дня. */
async function loadPromotions() {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("hours");
  const today = kyivDate(new Date());
  const rows = await db.promotion.findMany({
    where: { isActive: true },
    orderBy: [{ sort: "asc" }, { id: "desc" }],
  });
  return rows.filter((p) => {
    const start = isoDay(p.startsOn);
    const end = isoDay(p.endsOn);
    return (!start || start <= today) && (!end || end >= today);
  });
}

export async function getPromotions(locale: Locale): Promise<PromotionCard[]> {
  return (await loadPromotions()).map((p) => ({
    id: p.id,
    title: pick(p.titleUk, p.titleRu, locale),
    text: pick(p.textUk, p.textRu, locale),
    badge: pick(p.badgeUk, p.badgeRu, locale),
    endsOn: isoDay(p.endsOn),
  }));
}

// ───────────── Документи ─────────────

export type DocumentLink = { id: string; title: string; href: string; mimeType: string; size: number };

export function documentHref(id: string, fileName: string) {
  return `/api/documents/${id}/${fileName}`;
}

async function loadDocuments() {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("days");
  return db.document.findMany({
    where: { isPublished: true },
    orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
    select: { id: true, titleUk: true, titleRu: true, fileName: true, mimeType: true, size: true },
  });
}

export async function getDocuments(locale: Locale): Promise<DocumentLink[]> {
  return (await loadDocuments()).map((d) => ({
    id: d.id,
    title: pick(d.titleUk, d.titleRu, locale),
    href: documentHref(d.id, d.fileName),
    mimeType: d.mimeType,
    size: d.size,
  }));
}

// ───────────── SEO та оголошення ─────────────

async function loadSeoMeta() {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("days");
  return db.seoMeta.findMany();
}

/** Заголовок і опис для пошуковиків, задані в адмінці (порожні — якщо не задані). */
export async function getSeoMeta(
  path: string,
  locale: Locale,
): Promise<{ title: string; description: string }> {
  const row = (await loadSeoMeta()).find((r) => r.path === path);
  if (!row) return { title: "", description: "" };
  return {
    title: pick(row.titleUk, row.titleRu, locale),
    description: pick(row.descriptionUk, row.descriptionRu, locale),
  };
}

export const ANNOUNCEMENT_KEY = "announcement";

export async function getAnnouncementSettings(): Promise<Announcement> {
  "use cache";
  cacheTag(CONTENT_TAG);
  cacheLife("days");
  const row = await db.setting.findUnique({ where: { key: ANNOUNCEMENT_KEY } });
  const parsed = announcementSchema.safeParse(row?.value);
  return parsed.success ? parsed.data : EMPTY_ANNOUNCEMENT;
}

export async function getAnnouncement(
  locale: Locale,
): Promise<{ text: string; href: string; tone: Announcement["tone"] } | null> {
  const a = await getAnnouncementSettings();
  if (!a.enabled) return null;
  return { text: pick(a.textUk, a.textRu, locale), href: a.href, tone: a.tone };
}
