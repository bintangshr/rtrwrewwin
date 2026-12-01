import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { parseId } from "@/lib/validation";
import { fileDownloadResponse, safeFileName } from "@/lib/upload";
import { DOCX_MIME } from "@/modules/letter-templates/docx";
import { previewTemplate } from "@/modules/letter-templates/letter-template.service";

// GET /api/v1/letter-templates/:id/preview — .docx terisi data contoh (pratinjau PDF menyusul di modul Surat).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const { buffer, name } = await previewTemplate(parseId((await params).id));
  return fileDownloadResponse(buffer, safeFileName(name, "pratinjau", ".docx"), DOCX_MIME);
});
