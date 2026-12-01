import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { getLetter } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id — detail: isian, lampiran, riwayat, status TTD, dan aksi yang boleh dilakukan pengguna.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getLetter(user, parseId((await params).id)));
});
