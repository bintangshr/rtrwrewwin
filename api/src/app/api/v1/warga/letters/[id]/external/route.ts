import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { hit } from "@/lib/rate-limit";
import { parseId } from "@/lib/validation";
import { readMultipart } from "@/lib/upload";
import { getMyLetter } from "@/modules/letters/letter-warga.service";
import { MAX_SOURCE_PDF_BYTES, resubmitExternalLetter } from "@/modules/letters/letter-external.service";

// PUT /api/v1/warga/letters/:id/external — ajukan ulang PDF eksternal (status REVISION_CITIZEN).
// Multipart: file? (PDF baru), note?
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  if (!hit(`warga-letter-ext:${warga.accountId}`, 10, 60 * 60 * 1000)) throw errors.tooManyRequests();
  const id = parseId((await params).id);
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_SOURCE_PDF_BYTES, fileRequired: false });
  await resubmitExternalLetter(warga, id, file, fields.note, wargaActorFrom(req, warga));
  return NextResponse.json(await getMyLetter(warga, id));
});
