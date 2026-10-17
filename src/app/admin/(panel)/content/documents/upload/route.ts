import { createHash } from "node:crypto";
import { revalidateTag } from "next/cache";
import { audit, requireStaff } from "@/lib/admin/auth";
import { PermissionError } from "@/lib/admin/permissions";
import { CONTENT_TAG } from "@/lib/content";
import {
  DOCUMENT_MAX_BYTES,
  contentErrors,
  detectDocumentType,
  documentMetaSchema,
  safeFileName,
} from "@/lib/content/schema";
import { db } from "@/lib/db";
import { log } from "@/lib/log";

/**
 * Завантаження документа якості (POST multipart: file, titleUk, titleRu).
 * Окремий обробник, а не server action: у server action обмеження розміру 1 МБ, а сертифікати бувають більші.
 * Тип файлу визначається за вмістом; дозволені PDF, PNG, JPEG, WebP до 8 МБ.
 */
export async function POST(request: Request) {
  const json = (status: number, body: object) => Response.json(body, { status });
  try {
    const staff = await requireStaff("content.manage", "action");

    // захист від запитів з чужих сайтів (додатково до cookie SameSite=Strict)
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host"))
      return json(403, { ok: false, error: "Запит з іншого сайту" });

    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > DOCUMENT_MAX_BYTES + 64 * 1024)
      return json(413, { ok: false, error: "Файл більший за 8 МБ" });

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return json(400, { ok: false, error: "Оберіть файл" });
    if (file.size > DOCUMENT_MAX_BYTES) return json(413, { ok: false, error: "Файл більший за 8 МБ" });

    const meta = documentMetaSchema.safeParse({
      titleUk: form.get("titleUk") ?? "",
      titleRu: form.get("titleRu") ?? "",
      isPublished: form.get("isPublished") !== "false",
      sort: form.get("sort") ?? 0,
    });
    if (!meta.success)
      return json(400, { ok: false, error: "Перевірте виділені поля", fields: contentErrors(meta.error) });

    const bytes = new Uint8Array(await file.arrayBuffer());
    const mimeType = detectDocumentType(bytes);
    if (!mimeType) return json(415, { ok: false, error: "Підходять лише PDF, PNG, JPEG або WebP" });

    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const fileName = safeFileName(file.name, mimeType);
    const row = await db.document.create({
      data: { ...meta.data, fileName, mimeType, size: bytes.byteLength, sha256, data: bytes },
      select: { id: true },
    });
    await audit(staff, "content.document.upload", "document", row.id, {
      title: meta.data.titleUk,
      fileName,
      mimeType,
      size: bytes.byteLength,
      sha256,
    });
    // updateTag доступний лише в server actions; { expire: 0 } — так само одразу, без застарілої копії
    revalidateTag(CONTENT_TAG, { expire: 0 });
    return json(200, { ok: true, id: row.id });
  } catch (error) {
    if (error instanceof PermissionError) return json(403, { ok: false, error: "Недостатньо прав" });
    log.error("admin.content", { action: "document.upload", error });
    return json(500, { ok: false, error: "Не вдалося зберегти файл" });
  }
}
