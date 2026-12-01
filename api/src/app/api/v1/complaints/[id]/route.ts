import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { getComplaint } from "@/modules/complaints/complaint.service";

// GET /api/v1/complaints/:id — detail, kontak pelapor, foto, riwayat penanganan, canProcess/canResolve/canReject.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getComplaint(user, parseId((await params).id)));
});
