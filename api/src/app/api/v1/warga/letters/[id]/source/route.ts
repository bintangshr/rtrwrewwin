import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { parseId } from "@/lib/validation";
import { letterFileResponse } from "@/modules/letters/file-response";
import { readSourcePdf } from "@/modules/letters/letter-external.service";

// GET /api/v1/warga/letters/:id/source — PDF asli yang diunggah (sebelum/sesudah TTD).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  const id = parseId((await params).id);
  return letterFileResponse(await readSourcePdf({ id, householdId: warga.householdId }));
});
