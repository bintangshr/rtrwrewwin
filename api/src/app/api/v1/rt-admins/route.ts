import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createRtAdminSchema, listRtAdminsQuery } from "@/modules/rt-admins/rt-admin.schema";
import { createRtAdmin, listRtAdmins } from "@/modules/rt-admins/rt-admin.service";

// GET /api/v1/rt-admins?rtId=&position=&q=&active=&page=&pageSize= — daftar pengurus RT.
// Admin RW: semua RT. Ketua RT: RT-nya sendiri (rtId diabaikan).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listRtAdmins(user, parseQuery(req, listRtAdminsQuery)));
});

// POST /api/v1/rt-admins — buat akun pengurus RT. Satu akun aktif per jabatan Ketua/Sekretaris/Bendahara;
// STAF (jabatan bebas) boleh lebih dari satu: { position: "STAF", title, permissions: [...] }.
// Ketua RT hanya untuk RT-nya sendiri dan tidak bisa membuat akun Ketua.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const input = await parseBody(req, createRtAdminSchema);
  const created = await createRtAdmin(user, input, actorFrom(req, user.id));
  return NextResponse.json(created, { status: 201 });
});
