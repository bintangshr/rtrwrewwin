import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { COMPLAINT_CATEGORIES, COMPLAINT_TYPES } from "@/modules/complaints/complaint.schema";

// GET /api/v1/warga/complaints/categories — pilihan kategori laporan (`data`) dan jenis masukan (`types`).
export const GET = handler(async (req) => {
  await requireWarga(req);
  return NextResponse.json({
    data: Object.entries(COMPLAINT_CATEGORIES).map(([value, label]) => ({ value, label })),
    types: Object.entries(COMPLAINT_TYPES).map(([value, label]) => ({ value, label })),
  });
});
