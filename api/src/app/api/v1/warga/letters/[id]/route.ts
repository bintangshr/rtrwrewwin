import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { readMultipartFiles } from "@/lib/upload";
import { parseId } from "@/lib/validation";
import { getMyLetter, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES, resubmitLetter } from "@/modules/letters/letter-warga.service";

type Params = { id: string };

// GET /api/v1/warga/letters/:id — status, catatan revisi/penolakan, riwayat.
export const GET = handler<Params>(async (req, { params }) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await getMyLetter(warga, parseId((await params).id)));
});

// PUT /api/v1/warga/letters/:id — perbaiki & ajukan ulang surat yang dikembalikan (multipart: data, files opsional).
export const PUT = handler<Params>(async (req, { params }) => {
  const warga = await requireWarga(req);
  const id = parseId((await params).id);
  const { files, fields } = await readMultipartFiles(req, { maxFiles: MAX_ATTACHMENTS, maxBytesPerFile: MAX_ATTACHMENT_BYTES });
  let data: unknown = {};
  try {
    data = fields.data ? JSON.parse(fields.data) : {};
  } catch {
    throw errors.badRequest("Field 'data' harus berupa JSON yang valid.");
  }
  return NextResponse.json(await resubmitLetter(warga, id, data, files, wargaActorFrom(req, warga)));
});
