import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseQuery } from "@/lib/validation";
import { listComplaintsQuery } from "@/modules/complaints/complaint.schema";
import { listComplaints } from "@/modules/complaints/complaint.service";

// GET /api/v1/complaints?status=&category=&rtId=&q=&page=&pageSize=
// Admin RW: semua pengaduan (lihat saja). Admin RT dengan izin "Tanggapi pengaduan": pengaduan RT-nya.
// meta.counts = jumlah per status (untuk tab filter).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listComplaints(user, parseQuery(req, listComplaintsQuery)));
});
