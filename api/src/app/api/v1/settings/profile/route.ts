import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { updateRwProfileSchema } from "@/modules/settings/rw-profile.schema";
import { getRwProfile, updateRwProfile } from "@/modules/settings/rw-profile.service";

// GET /api/v1/settings/profile — profil RW + pratinjau kop surat. Khusus Admin RW.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json(await getRwProfile());
});

// PATCH /api/v1/settings/profile — { name, kelurahan, kecamatan, kota, kotaType, address, phone, email }.
export const PATCH = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const input = await parseBody(req, updateRwProfileSchema);
  return NextResponse.json(await updateRwProfile(input, actorFrom(req, user.id)));
});
