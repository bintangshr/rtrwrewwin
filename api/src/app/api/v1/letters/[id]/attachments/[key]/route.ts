import { handler, errors } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { letterFileResponse } from "@/modules/letters/file-response";
import { readLetterAttachment } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/attachments/:key — lampiran surat ("ktp" = foto KTP dari data warga, diaudit).
export const GET = handler<{ id: string; key: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const { id, key } = await params;
  // Key hanya "ktp" atau UUID lampiran — tidak pernah path bebas.
  if (key !== "ktp" && !/^[0-9a-f-]{36}$/.test(key)) throw errors.notFound("Lampiran tidak ditemukan.");
  return letterFileResponse(await readLetterAttachment(user, parseId(id), key, actorFrom(req, user.id)));
});
