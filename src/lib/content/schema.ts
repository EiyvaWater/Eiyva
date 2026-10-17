import { z } from "zod";
import { safeHref } from "./markup.ts";

/**
 * Перевірка форм розділу «Контент» в адмінці — на сервері (їй довіряємо) і в браузері (підказки).
 * Адмінка лише українською, тож тексти помилок — одразу українською.
 */

const str = (max: number) => z.string().trim().max(max, `Не більше ${max} символів`);
const required = (max: number) => str(max).min(1, "Заповніть поле");
/** Довгий текст у розмітці: рядки Windows → \n, пробіли по краях — геть. */
const body = z
  .string()
  .max(50_000, "Текст задовгий (до 50 000 символів)")
  .transform((s) => s.replace(/\r\n?/g, "\n").trim());

export const SEO_TITLE_MAX = 70;
export const SEO_DESCRIPTION_MAX = 200;

const seo = {
  seoTitleUk: str(SEO_TITLE_MAX),
  seoTitleRu: str(SEO_TITLE_MAX),
  seoDescriptionUk: str(SEO_DESCRIPTION_MAX),
  seoDescriptionRu: str(SEO_DESCRIPTION_MAX),
};

export const sitePageSchema = z.object({
  titleUk: required(160),
  titleRu: required(160),
  bodyUk: body.pipe(z.string().min(1, "Додайте текст сторінки")),
  bodyRu: body.pipe(z.string().min(1, "Додайте текст сторінки")),
  ...seo,
});
export type SitePageInput = z.input<typeof sitePageSchema>;

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const articleSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Адреса — щонайменше 3 символи")
    .max(120, "Не більше 120 символів")
    .regex(SLUG_RE, "Лише латиниця, цифри й дефіси: yak-obraty-vodu"),
  titleUk: required(160),
  titleRu: required(160),
  excerptUk: str(300),
  excerptRu: str(300),
  bodyUk: body.pipe(z.string().min(1, "Додайте текст статті")),
  bodyRu: body,
  ...seo,
  published: z.boolean(),
});
export type ArticleInput = z.input<typeof articleSchema>;

const day = z
  .string()
  .trim()
  .refine((s) => s === "" || /^\d{4}-\d{2}-\d{2}$/.test(s), "Дата у форматі РРРР-ММ-ДД")
  .transform((s) => s || null);

export const promotionSchema = z
  .object({
    titleUk: required(120),
    titleRu: required(120),
    textUk: str(1000),
    textRu: str(1000),
    badgeUk: str(30),
    badgeRu: str(30),
    startsOn: day,
    endsOn: day,
    isActive: z.boolean(),
    sort: z.coerce.number().int("Ціле число").min(0, "Від 0").max(999, "До 999"),
  })
  .refine((p) => !p.startsOn || !p.endsOn || p.startsOn <= p.endsOn, {
    path: ["endsOn"],
    message: "Кінець не може бути раніше початку",
  });
export type PromotionInput = z.input<typeof promotionSchema>;

export const seoMetaSchema = z.object({
  titleUk: str(SEO_TITLE_MAX),
  titleRu: str(SEO_TITLE_MAX),
  descriptionUk: str(SEO_DESCRIPTION_MAX),
  descriptionRu: str(SEO_DESCRIPTION_MAX),
});
export type SeoMetaInput = z.input<typeof seoMetaSchema>;

/** Оголошення — смужка над шапкою сайту («31 грудня не доставляємо»). */
export const announcementSchema = z
  .object({
    enabled: z.boolean(),
    tone: z.enum(["info", "warning"]),
    textUk: str(160),
    textRu: str(160),
    href: str(200).refine((s) => s === "" || safeHref(s) !== null, "Адреса: /katalog або https://…"),
  })
  .refine((a) => !a.enabled || (a.textUk && a.textRu), {
    path: ["textUk"],
    message: "Щоб увімкнути, заповніть текст обома мовами",
  });
export type Announcement = z.output<typeof announcementSchema>;
export const EMPTY_ANNOUNCEMENT: Announcement = {
  enabled: false,
  tone: "info",
  textUk: "",
  textRu: "",
  href: "",
};

export const documentMetaSchema = z.object({
  titleUk: required(160),
  titleRu: required(160),
  isPublished: z.boolean(),
  sort: z.coerce.number().int("Ціле число").min(0, "Від 0").max(999, "До 999"),
});

/** Помилки zod → { поле: текст } (перша помилка для кожного поля). */
export function contentErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

// ───────────── Адреса статті з назви ─────────────

const TRANSLIT: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "h",
  ґ: "g",
  д: "d",
  е: "e",
  є: "ie",
  ж: "zh",
  з: "z",
  и: "y",
  і: "i",
  ї: "i",
  й: "i",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "kh",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ь: "",
  ю: "iu",
  я: "ia",
  ы: "y",
  э: "e",
  ё: "e",
  ъ: "",
};

/** «Як обрати воду для дому?» → «yak-obraty-vodu-dlia-domu» (транслітерація за правилами КМУ). */
/** На початку слова: є → ye, ї → yi, й → y, ю → yu, я → ya. */
const WORD_START: Record<string, string> = { є: "ye", ї: "yi", й: "y", ю: "yu", я: "ya" };

export function slugify(title: string): string {
  const chars = title
    .toLowerCase()
    .replace(/['’ʼ`"]/g, "")
    .split("");
  return chars
    .map((ch, i) => {
      const atStart = i === 0 || !/[\p{L}\p{N}]/u.test(chars[i - 1]);
      return (atStart ? WORD_START[ch] : undefined) ?? TRANSLIT[ch] ?? ch;
    })
    .join("")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

// ───────────── Файли документів ─────────────

export const DOCUMENT_MAX_BYTES = 8 * 1024 * 1024;
export type DocumentMime = "application/pdf" | "image/png" | "image/jpeg" | "image/webp";

/** Тип файлу — за вмістом (перші байти), а не за назвою чи тим, що повідомив браузер. */
export function detectDocumentType(bytes: Uint8Array): DocumentMime | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // %PDF-
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

const EXT: Record<DocumentMime, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/** Безпечна назва файлу для завантаження: латиниця, цифри, дефіс + правильне розширення. */
export function safeFileName(original: string, mime: DocumentMime): string {
  const base = slugify(original.replace(/\.[a-z0-9]{1,5}$/i, "")) || "document";
  return `${base.slice(0, 100)}.${EXT[mime]}`;
}
