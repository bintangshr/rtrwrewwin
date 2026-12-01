import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { readMultipart } from "@/lib/upload";
import { importHouseholds } from "@/modules/households/household-import.service";

// POST /api/v1/households/import — multipart: file (.xlsx/.csv ≤ 5 MB), commit = "true" untuk menyimpan.
// Tanpa commit → pratinjau (jumlah baris baru, NIK yang sudah ada, baris bermasalah). Admin RW (kolom RT wajib) atau Ketua/Sekretaris RT.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const { file, fields } = await readMultipart(req, { maxBytes: 5 * 1024 * 1024 });
  return NextResponse.json(await importHouseholds(user, file!, { commit: fields.commit === "true" }, actorFrom(req, user.id)));
});
