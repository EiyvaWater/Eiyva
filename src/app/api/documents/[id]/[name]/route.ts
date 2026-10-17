import { db } from "@/lib/db";
import { fileSecurityHeaders } from "@/lib/content/files";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Файл документа якості (PDF/зображення з адмінки). Відкривається в браузері, не завантажується примусово.
 * Тип файлу перевірено при завантаженні за вмістом; заголовки нижче не дають браузеру «вгадувати» тип
 * і запускати щось із файлу (lib/content/files.ts).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Not found", { status: 404 });

  const doc = await db.document.findFirst({
    where: { id, isPublished: true },
    select: { data: true, mimeType: true, fileName: true, sha256: true, size: true },
  });
  if (!doc) return new Response("Not found", { status: 404 });

  const etag = `"${doc.sha256}"`;
  const headers = {
    "Content-Type": doc.mimeType,
    "Content-Disposition": `inline; filename="${doc.fileName}"`,
    "Cache-Control": "public, max-age=3600, s-maxage=3600",
    ETag: etag,
    ...fileSecurityHeaders(doc.mimeType),
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(doc.data), {
    headers: { ...headers, "Content-Length": String(doc.size) },
  });
}
