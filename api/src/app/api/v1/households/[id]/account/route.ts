import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { removeWargaAccount } from "@/modules/households/household.service";

// DELETE /api/v1/households/:id/account — lepas akun aplikasi (akun, sesi & perangkat dihapus; No. HP dikosongkan).
// Dipakai bila akun dibuat orang yang salah atau warga ganti nomor; warga bisa mendaftar ulang dari aplikasi.
export const DELETE = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const id = parseId((await params).id);
  return NextResponse.json(await removeWargaAccount(user, id, actorFrom(req, user.id)));
});
