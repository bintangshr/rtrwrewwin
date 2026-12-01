import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireSecurityManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createGuardSchema, listGuardsQuery } from "@/modules/security/security.schema";
import { createGuard, listGuards } from "@/modules/security/guard.service";

// GET /api/v1/security/guards?q=&active=&page=&pageSize= — daftar akun satpam (Ketua RW / PIC Keamanan).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  return NextResponse.json(await listGuards(parseQuery(req, listGuardsQuery)));
});

// POST /api/v1/security/guards — { name, phone, username?, password } → akun satpam (wajib ganti password saat login pertama).
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireSecurityManager(user);
  const input = await parseBody(req, createGuardSchema);
  return NextResponse.json(await createGuard(input, actorFrom(req, user.id)), { status: 201 });
});
