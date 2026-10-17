import { Suspense } from "react";
import { requireStaff } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { DocumentManager } from "@/components/admin/content/document-manager";
import { kyivTime } from "@/components/admin/ui";
import { Skeleton } from "@/components/ui/badge";

export const metadata = { title: "Документи — Контент" };

export default function DocumentsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 rounded-block" />}>
      <List />
    </Suspense>
  );
}

async function List() {
  await requireStaff("content.manage");
  const docs = await db.document.findMany({
    select: {
      id: true,
      titleUk: true,
      titleRu: true,
      fileName: true,
      mimeType: true,
      size: true,
      isPublished: true,
      sort: true,
      createdAt: true,
    },
    orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
  });
  return <DocumentManager docs={docs.map((d) => ({ ...d, createdAt: kyivTime(d.createdAt) }))} />;
}
