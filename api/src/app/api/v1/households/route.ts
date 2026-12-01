import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseQuery } from "@/lib/validation";
import { createHouseholdSchema, listHouseholdsQuery } from "@/modules/households/household.schema";
import { createHousehold, listHouseholds } from "@/modules/households/household.service";

// GET /api/v1/households?rtId=&q=&status=ACTIVE|MOVED&complete=&activated=&page=&pageSize=
// Admin RW: semua RT (filter rtId). Admin RT: hanya RT-nya sendiri.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listHouseholds(user, parseQuery(req, listHouseholdsQuery)));
});

// POST /api/v1/households — Admin RW / Ketua / Sekretaris RT menyiapkan data KK
// { rtId (wajib untuk RW), nik, headName, kkNumber?, houseNo?, street?, phone? + password? (akun langsung dibuat), members? }.
// Tanpa phone & password, warga mendaftar sendiri di aplikasi (dihubungkan lewat NIK, lalu disetujui pengurus).
// members (opsional, tanpa NIK): [{ name, relation: SPOUSE|CHILD|PARENT|IN_LAW|SIBLING|GRANDCHILD|NEPHEW|RELATIVE|OTHER, dob? }].
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const input = await parseBody(req, createHouseholdSchema);
  return NextResponse.json(await createHousehold(user, input, actorFrom(req, user.id)), { status: 201 });
});
