import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { standardVariableList } from "@/modules/letter-templates/letter-template.service";

// GET /api/v1/letter-templates/variables — daftar variabel standar untuk panel editor.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json({ data: standardVariableList() });
});
