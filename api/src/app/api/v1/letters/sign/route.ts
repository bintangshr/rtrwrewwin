import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { bulkSignSchema } from "@/modules/letters/letter.schema";
import { bulkSign } from "@/modules/letters/letter.service";

// POST /api/v1/letters/sign — TTD massal oleh Admin RW { ids: [...] }; hasil dilaporkan per surat.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const { ids } = await parseBody(req, bulkSignSchema);
  return NextResponse.json(await bulkSign(user, ids, actorFrom(req, user.id)));
});
