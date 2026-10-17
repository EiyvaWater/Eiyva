"use server";

import { revalidatePath, updateTag } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { audit, requireStaff } from "@/lib/admin/auth";
import { PermissionError } from "@/lib/admin/permissions";
import { ANNOUNCEMENT_KEY, CONTENT_TAG } from "@/lib/content";
import { isSeoPath, isSitePageKey } from "@/lib/content/pages";
import {
  announcementSchema,
  articleSchema,
  contentErrors,
  documentMetaSchema,
  promotionSchema,
  seoMetaSchema,
  sitePageSchema,
  type ArticleInput,
  type PromotionInput,
  type SeoMetaInput,
  type SitePageInput,
} from "@/lib/content/schema";
import { db } from "@/lib/db";
import { log } from "@/lib/log";

/**
 * Дії розділу «Контент». Кожна: перевірка права на сервері → перевірка даних (zod) → запис →
 * журнал дій (які поля змінено) → updateTag("content"), щоб сайт показав нове одразу.
 */

export type ContentResult =
  { ok: true; id?: string | number } | { ok: false; error: string; fields?: Record<string, string> };

const INVALID = "Перевірте виділені поля";

function fail(error: unknown, action: string): ContentResult {
  if (error instanceof PermissionError) return { ok: false, error: "Недостатньо прав" };
  log.error("admin.content", { action, error });
  return { ok: false, error: "Помилка збереження" };
}

/** Назви полів, що змінилися (самі тексти в журнал не пишемо — вони довгі). */
function changedFields(before: Record<string, unknown> | null, after: Record<string, unknown>) {
  return Object.keys(after).filter((k) => {
    const a = after[k];
    const b = before?.[k];
    return (a instanceof Date ? a.getTime() : a) !== (b instanceof Date ? b.getTime() : b);
  });
}

function refresh(...paths: string[]) {
  updateTag(CONTENT_TAG);
  for (const p of paths) revalidatePath(p);
}

const isUniqueError = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

// ───────────── Сторінки ─────────────

export async function saveSitePage(key: string, input: SitePageInput): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    if (!isSitePageKey(key)) return { ok: false, error: "Невідома сторінка" };
    const parsed = sitePageSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: INVALID, fields: contentErrors(parsed.error) };

    const before = await db.sitePage.findUnique({ where: { key } });
    const changed = changedFields(before, parsed.data);
    if (before && changed.length === 0) return { ok: true };
    await db.sitePage.upsert({
      where: { key },
      create: { key, ...parsed.data },
      // відредагована людиною сторінка — вже не заглушка
      update: { ...parsed.data, placeholder: false },
    });
    await audit(staff, "content.page.update", "site_page", key, { changed });
    refresh("/admin/content/pages");
    return { ok: true };
  } catch (error) {
    return fail(error, "page.update");
  }
}

// ───────────── Статті ─────────────

export async function saveArticle(id: number | null, input: ArticleInput): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    const parsed = articleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: INVALID, fields: contentErrors(parsed.error) };
    const { published, ...fields } = parsed.data;
    const status = published ? "PUBLISHED" : "DRAFT";

    if (id === null) {
      const row = await db.article.create({
        data: { ...fields, status, publishedAt: published ? new Date() : null },
      });
      await audit(staff, "content.article.create", "article", String(row.id), { slug: row.slug, status });
      refresh("/admin/content/articles");
      return { ok: true, id: row.id };
    }

    const before = await db.article.findUnique({ where: { id } });
    if (!before) return { ok: false, error: "Статтю не знайдено" };
    const changed = changedFields(before, { ...fields, status });
    if (changed.length === 0) return { ok: true, id };
    await db.article.update({
      where: { id },
      data: {
        ...fields,
        status,
        // дата першої публікації не змінюється при повторній публікації
        publishedAt: published ? (before.publishedAt ?? new Date()) : before.publishedAt,
      },
    });
    const action =
      before.status !== status
        ? published
          ? "content.article.publish"
          : "content.article.unpublish"
        : "content.article.update";
    await audit(staff, action, "article", String(id), {
      changed,
      ...(before.slug !== fields.slug ? { slug: [before.slug, fields.slug] } : {}),
    });
    refresh("/admin/content/articles", `/admin/content/articles/${id}`);
    return { ok: true, id };
  } catch (error) {
    if (isUniqueError(error))
      return { ok: false, error: INVALID, fields: { slug: "Така адреса вже є в іншої статті" } };
    return fail(error, "article.save");
  }
}

export async function deleteArticle(id: number): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    const row = await db.article.delete({ where: { id } }).catch(() => null);
    if (!row) return { ok: false, error: "Статтю не знайдено" };
    await audit(staff, "content.article.delete", "article", String(id), {
      slug: row.slug,
      title: row.titleUk,
    });
    refresh("/admin/content/articles");
    return { ok: true };
  } catch (error) {
    return fail(error, "article.delete");
  }
}

// ───────────── Акції ─────────────

const toDate = (day: string | null) => (day ? new Date(`${day}T00:00:00Z`) : null);

export async function savePromotion(id: number | null, input: PromotionInput): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    const parsed = promotionSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: INVALID, fields: contentErrors(parsed.error) };
    const data = {
      ...parsed.data,
      startsOn: toDate(parsed.data.startsOn),
      endsOn: toDate(parsed.data.endsOn),
    };

    if (id === null) {
      const row = await db.promotion.create({ data });
      await audit(staff, "content.promotion.create", "promotion", String(row.id), { title: row.titleUk });
      refresh("/admin/content/promotions");
      return { ok: true, id: row.id };
    }
    const before = await db.promotion.findUnique({ where: { id } });
    if (!before) return { ok: false, error: "Акцію не знайдено" };
    const changed = changedFields(before, data);
    if (changed.length === 0) return { ok: true, id };
    await db.promotion.update({ where: { id }, data });
    await audit(staff, "content.promotion.update", "promotion", String(id), { changed });
    refresh("/admin/content/promotions", `/admin/content/promotions/${id}`);
    return { ok: true, id };
  } catch (error) {
    return fail(error, "promotion.save");
  }
}

export async function deletePromotion(id: number): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    const row = await db.promotion.delete({ where: { id } }).catch(() => null);
    if (!row) return { ok: false, error: "Акцію не знайдено" };
    await audit(staff, "content.promotion.delete", "promotion", String(id), { title: row.titleUk });
    refresh("/admin/content/promotions");
    return { ok: true };
  } catch (error) {
    return fail(error, "promotion.delete");
  }
}

// ───────────── SEO сторінок з кодом ─────────────

export async function saveSeoMeta(path: string, input: SeoMetaInput): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    if (!isSeoPath(path)) return { ok: false, error: "Невідома сторінка" };
    const parsed = seoMetaSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: INVALID, fields: contentErrors(parsed.error) };

    const before = await db.seoMeta.findUnique({ where: { path } });
    const empty = Object.values(parsed.data).every((v) => v === "");
    if (empty) {
      if (before) await db.seoMeta.delete({ where: { path } });
    } else {
      await db.seoMeta.upsert({ where: { path }, create: { path, ...parsed.data }, update: parsed.data });
    }
    await audit(staff, "content.seo.update", "seo_meta", path, {
      before: before ?? null,
      after: empty ? null : parsed.data,
    });
    refresh("/admin/content/seo");
    return { ok: true };
  } catch (error) {
    return fail(error, "seo.update");
  }
}

// ───────────── Оголошення ─────────────

export async function saveAnnouncement(input: unknown): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    const parsed = announcementSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: INVALID, fields: contentErrors(parsed.error) };
    const before = await db.setting.findUnique({ where: { key: ANNOUNCEMENT_KEY } });
    await db.setting.upsert({
      where: { key: ANNOUNCEMENT_KEY },
      create: { key: ANNOUNCEMENT_KEY, value: parsed.data },
      update: { value: parsed.data },
    });
    await audit(staff, "content.announcement.update", "setting", ANNOUNCEMENT_KEY, {
      before: before?.value ?? null,
      after: parsed.data,
    });
    refresh("/admin/content/announcement");
    return { ok: true };
  } catch (error) {
    return fail(error, "announcement.update");
  }
}

// ───────────── Документи (сам файл завантажується через documents/upload/route.ts) ─────────────

export async function updateDocument(
  id: string,
  input: { titleUk: string; titleRu: string; isPublished: boolean; sort: string | number },
): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    const parsed = documentMetaSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: INVALID, fields: contentErrors(parsed.error) };
    const before = await db.document.findUnique({
      where: { id },
      select: { titleUk: true, titleRu: true, isPublished: true, sort: true },
    });
    if (!before) return { ok: false, error: "Документ не знайдено" };
    const changed = changedFields(before, parsed.data);
    if (changed.length === 0) return { ok: true };
    await db.document.update({ where: { id }, data: parsed.data });
    await audit(staff, "content.document.update", "document", id, { changed });
    refresh("/admin/content/documents");
    return { ok: true };
  } catch (error) {
    return fail(error, "document.update");
  }
}

export async function deleteDocument(id: string): Promise<ContentResult> {
  try {
    const staff = await requireStaff("content.manage", "action");
    const row = await db.document
      .delete({ where: { id }, select: { titleUk: true, fileName: true, sha256: true } })
      .catch(() => null);
    if (!row) return { ok: false, error: "Документ не знайдено" };
    await audit(staff, "content.document.delete", "document", id, row);
    refresh("/admin/content/documents");
    return { ok: true };
  } catch (error) {
    return fail(error, "document.delete");
  }
}
