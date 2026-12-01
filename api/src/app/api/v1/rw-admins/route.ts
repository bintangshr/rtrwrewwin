import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createRwAdminSchema, listRwAdminsQuery } from "@/modules/rw-admins/rw-admin.schema";
import { createRwAdmin, listRwAdmins } from "@/modules/rw-admins/rw-admin.service";

// GET /api/v1/rw-admins?q=&active=&page=&pageSize= — daftar Admin RW.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json(await listRwAdmins(parseQuery(req, listRwAdminsQuery)));
});

// POST /api/v1/rw-admins — buat Admin RW baru.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const input = await parseBody(req, createRwAdminSchema);
  const created = await createRwAdmin(input, actorFrom(req, user.id));
  return NextResponse.json(created, { status: 201 });
});
