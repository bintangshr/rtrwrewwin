import { NextResponse } from "next/server";
import { z } from "zod";
import { handler, errors } from "@/lib/errors";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { hit } from "@/lib/rate-limit";
import { readMultipart } from "@/lib/upload";
import { getMyLetter } from "@/modules/letters/letter-warga.service";
import { MAX_SOURCE_PDF_BYTES, submitExternalLetter } from "@/modules/letters/letter-external.service";

const flowSchema = z.enum(["RT_RW", "RT_ONLY", "RW_ONLY"]);

// POST /api/v1/warga/letters/external — minta TTD atas PDF eksternal (Disdukcapil dkk).
// Multipart: flow (RT_RW|RT_ONLY|RW_ONLY), file (PDF ≤ 10 MB), note? (teks singkat).
export const POST = handler(async (req) => {
  const warga = await requireWarga(req);
  if (!hit(`warga-letter-ext:${warga.accountId}`, 10, 60 * 60 * 1000)) throw errors.tooManyRequests();
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_SOURCE_PDF_BYTES, fileRequired: true });
  const parsed = flowSchema.safeParse(fields.flow);
  if (!parsed.success) throw errors.badRequest("Pilih penandatangan: RT_RW, RT_ONLY, atau RW_ONLY.");
  if (!file) throw errors.badRequest("Unggah berkas PDF yang akan ditandatangani.");
  const id = await submitExternalLetter(warga, parsed.data, file, fields.note, wargaActorFrom(req, warga));
  return NextResponse.json(await getMyLetter(warga, id), { status: 201 });
});
