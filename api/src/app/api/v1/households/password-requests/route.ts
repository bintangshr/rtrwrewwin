import { NextResponse } from "next/server";
import { z } from "zod";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager } from "@/lib/rbac";
import { parseQuery } from "@/lib/validation";
import { listResetRequests } from "@/modules/warga/password-reset.service";

const query = z.object({ status: z.enum(["PENDING", "DONE", "DISMISSED"]).default("PENDING") });

// GET /api/v1/households/password-requests?status=PENDING — permintaan "lupa password" dari aplikasi warga.
// Hanya Ketua RW / Ketua & Sekretaris RT (sama dengan reset & dismiss). Admin RT: RT-nya sendiri; Ketua RW: semua RT.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  return NextResponse.json(await listResetRequests(user, parseQuery(req, query).status));
});
