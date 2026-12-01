import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { rtUpdateHouseholdSchema } from "@/modules/households/household.schema";
import { deleteHousehold, getHousehold, updateHouseholdByStaff } from "@/modules/households/household.service";

type Params = { id: string };

// GET /api/v1/households/:id — detail (NIK & No. KK tersamar).
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getHousehold(user, parseId((await params).id)));
});

// PATCH /api/v1/households/:id — Ketua/Sekretaris RT mengubah data KK.
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const id = parseId((await params).id);
  const input = await parseBody(req, rtUpdateHouseholdSchema);
  return NextResponse.json(await updateHouseholdByStaff(user, id, input, actorFrom(req, user.id)));
});

// DELETE /api/v1/households/:id — hapus data salah input (soft delete). Untuk warga pindah pakai POST /move.
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  await deleteHousehold(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
