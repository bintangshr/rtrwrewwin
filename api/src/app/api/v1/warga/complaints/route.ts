import { NextResponse } from "next/server";
import { z } from "zod";
import { handler, errors } from "@/lib/errors";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { hit } from "@/lib/rate-limit";
import { readMultipartFiles } from "@/lib/upload";
import { createComplaintSchema } from "@/modules/complaints/complaint.schema";
import { parseQuery, paginationSchema } from "@/lib/validation";
import { MAX_PHOTO_BYTES, MAX_PHOTOS } from "@/modules/complaints/complaint.service";
import { listMyComplaints, submitComplaint } from "@/modules/complaints/complaint-warga.service";

// GET /api/v1/warga/complaints?type=&page=&pageSize= — masukan (kritik/saran/laporan) yang pernah dikirim keluarga ini.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req);
  const { page, pageSize, type } = parseQuery(
    req,
    paginationSchema.extend({ pageSize: paginationSchema.shape.pageSize.default(100), type: z.enum(["CRITIQUE", "SUGGESTION", "REPORT"]).optional() }),
  );
  return NextResponse.json(await listMyComplaints(warga, page, pageSize, type));
});

// POST /api/v1/warga/complaints — kirim masukan (multipart):
//   type (CRITIQUE|SUGGESTION|REPORT, bawaan REPORT), category (wajib untuk REPORT), title, description,
//   location (opsional), files (foto opsional, maks. 3 JPG/PNG ≤ 5 MB).
// Dibatasi 10 pengaduan per jam per akun.
export const POST = handler(async (req) => {
  const warga = await requireWarga(req);
  if (!hit(`complaint:${warga.accountId}`, 10, 60 * 60_000)) {
    throw errors.tooManyRequests("Terlalu banyak pengaduan dalam satu jam. Coba lagi nanti.");
  }
  const { files, fields } = await readMultipartFiles(req, { maxFiles: MAX_PHOTOS, maxBytesPerFile: MAX_PHOTO_BYTES });
  const input = createComplaintSchema.parse(fields);
  return NextResponse.json(await submitComplaint(warga, input, files, wargaActorFrom(req, warga)), { status: 201 });
});
