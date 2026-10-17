import { requireStaff } from "@/lib/admin/auth";
import { PermissionError } from "@/lib/admin/permissions";
import { db } from "@/lib/db";
import { fileSecurityHeaders } from "@/lib/content/files";

/** Перегляд файлу в адмінці — зокрема прихованого з сайту. Ті самі захисні заголовки, що й на сайті. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireStaff("content.manage", "action");
  } catch (error) {
    if (error instanceof PermissionError) return new Response("Forbidden", { status: 403 });
    throw error;
  }
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const doc = await db.document.findUnique({
    where: { id },
    select: { data: true, mimeType: true, fileName: true, size: true },
  });
  if (!doc) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(doc.data), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(doc.size),
      "Content-Disposition": `inline; filename="${doc.fileName}"`,
      "Cache-Control": "private, no-store",
      ...fileSecurityHeaders(doc.mimeType),
    },
  });
}
