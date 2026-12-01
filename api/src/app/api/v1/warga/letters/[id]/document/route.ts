import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { parseId } from "@/lib/validation";
import { letterFileResponse } from "@/modules/letters/file-response";
import { myLetterDocument } from "@/modules/letters/letter-warga.service";

// GET /api/v1/warga/letters/:id/document — unduh surat yang sudah selesai ditandatangani.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  return letterFileResponse(await myLetterDocument(warga, parseId((await params).id)));
});
