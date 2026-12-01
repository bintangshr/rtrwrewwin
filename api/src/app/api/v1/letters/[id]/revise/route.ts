import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { noteSchema } from "@/modules/letters/letter.schema";
import { reviseLetter } from "@/modules/letters/letter.service";

// POST /api/v1/letters/:id/revise — { version, note } (min. 5 karakter). RT → warga, RW → RT.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { version, note } = await parseBody(req, noteSchema);
  return NextResponse.json(await reviseLetter(user, id, version, note, actorFrom(req, user.id)));
});
