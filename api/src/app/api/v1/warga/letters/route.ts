import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { hit } from "@/lib/rate-limit";
import { readMultipartFiles } from "@/lib/upload";
import { parseId, parseQuery, paginationSchema } from "@/lib/validation";
import { listMyLetters, MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES, submitLetter } from "@/modules/letters/letter-warga.service";

// GET /api/v1/warga/letters — surat yang pernah diajukan keluarga ini.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req);
  const { page, pageSize } = parseQuery(req, paginationSchema.extend({ pageSize: paginationSchema.shape.pageSize.default(100) }));
  return NextResponse.json(await listMyLetters(warga, page, pageSize));
});

// POST /api/v1/warga/letters — ajukan surat (multipart):
//   templateId, data (JSON isian warga, mis. {"keperluan":"Mengurus KTP"}), files (maks. 3; JPG/PNG/PDF ≤ 5 MB).
// Syarat: data keluarga sudah lengkap & jenis surat aktif.
export const POST = handler(async (req) => {
  const warga = await requireWarga(req);
  if (!hit(`warga-letter:${warga.accountId}`, 10, 60 * 60 * 1000)) throw errors.tooManyRequests();
  const { files, fields } = await readMultipartFiles(req, { maxFiles: MAX_ATTACHMENTS, maxBytesPerFile: MAX_ATTACHMENT_BYTES });
  const templateId = parseId(fields.templateId ?? "");
  let data: unknown = {};
  try {
    data = fields.data ? JSON.parse(fields.data) : {};
  } catch {
    throw errors.badRequest("Field 'data' harus berupa JSON yang valid.");
  }
  return NextResponse.json(await submitLetter(warga, templateId, data, files, wargaActorFrom(req, warga)), { status: 201 });
});
