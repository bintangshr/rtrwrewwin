import { NextResponse } from "next/server";
import { z } from "zod";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { getStaffHousehold, setStaffHousehold } from "@/modules/users/user-household.service";

const body = z.object({ householdId: z.uuid("KK tidak valid.").nullable() }).strict();

// GET /api/v1/users/:id/household — KK yang ditautkan ke akun pengurus (Ketua RW).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getStaffHousehold(user, parseId((await params).id)));
});

// PUT /api/v1/users/:id/household — { householdId | null }. Tautkan / lepas KK milik pengurus (Ketua RW).
// 409 HOUSEHOLD_LINKED bila KK sudah ditautkan ke akun pengurus lain.
export const PUT = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { householdId } = await parseBody(req, body);
  return NextResponse.json(await setStaffHousehold(user, id, householdId, actorFrom(req, user.id)));
});
