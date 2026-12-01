import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { parseId } from "@/lib/validation";
import { getMyComplaint } from "@/modules/complaints/complaint-warga.service";

// GET /api/v1/warga/complaints/:id — status & tanggapan pengurus.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  return NextResponse.json(await getMyComplaint(warga, parseId((await params).id)));
});
