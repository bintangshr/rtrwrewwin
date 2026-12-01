import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { signSchema } from "@/modules/letters/letter.schema";
import { checkLetter } from "@/modules/letters/letter.service";

// POST /api/v1/letters/:id/check — { version }. Tahap RW: tandai kelengkapan sudah diperiksa (Sekretaris RW) sebelum TTD.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { version } = await parseBody(req, signSchema);
  return NextResponse.json(await checkLetter(user, id, version, actorFrom(req, user.id)));
});
