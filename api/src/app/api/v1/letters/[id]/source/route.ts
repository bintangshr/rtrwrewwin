import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom, audit } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { letterFileResponse } from "@/modules/letters/file-response";
import { readSourcePdf } from "@/modules/letters/letter-external.service";
import { assertCanAccessLetters, scopeWhere } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/source — PDF asli yang diunggah warga (hanya pengurus berizin surat).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  assertCanAccessLetters(user);
  const id = parseId((await params).id);
  const file = await readSourcePdf({ id, ...scopeWhere(user) });
  await audit(actorFrom(req, user.id), "LETTER_SOURCE_VIEW", "letter_request", id);
  return letterFileResponse(file);
});
