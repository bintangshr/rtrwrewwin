import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { listActiveTemplatesForWarga } from "@/modules/letter-templates/letter-template.service";

// GET /api/v1/warga/letter-templates — jenis surat yang bisa diajukan (hanya template aktif) + isian yang harus diisi.
export const GET = handler(async (req) => {
  await requireWarga(req);
  return NextResponse.json(await listActiveTemplatesForWarga());
});
