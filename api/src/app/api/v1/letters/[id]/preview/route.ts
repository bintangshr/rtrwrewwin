import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { letterFileResponse } from "@/modules/letters/file-response";
import { previewLetter } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/preview — surat terisi data pemohon (PDF bila LibreOffice tersedia, .docx bila belum).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return letterFileResponse(await previewLetter(user, parseId((await params).id)));
});
