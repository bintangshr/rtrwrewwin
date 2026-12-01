import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { letterFileResponse } from "@/modules/letters/file-response";
import { staffFinalDocument } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/document — dokumen final yang sudah ditandatangani.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return letterFileResponse(await staffFinalDocument(user, parseId((await params).id)));
});
