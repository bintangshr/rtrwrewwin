import { handler, errors } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { privateImageResponse } from "@/lib/image";
import { parseId } from "@/lib/validation";
import { readComplaintPhoto } from "@/modules/complaints/complaint.service";

// GET /api/v1/complaints/:id/photos/:photo — foto pelapor / bukti penanganan.
export const GET = handler<{ id: string; photo: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const { id, photo } = await params;
  if (!/^[0-9a-f-]{36}$/.test(photo)) throw errors.notFound("Foto tidak ditemukan.");
  const img = await readComplaintPhoto(user, parseId(id), photo);
  return privateImageResponse(img.buffer, img.type);
});
