import { handler, errors } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { privateImageResponse } from "@/lib/image";
import { parseId } from "@/lib/validation";
import { myComplaintPhoto } from "@/modules/complaints/complaint-warga.service";

// GET /api/v1/warga/complaints/:id/photos/:photo — foto sendiri / bukti penanganan dari pengurus.
export const GET = handler<{ id: string; photo: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  const { id, photo } = await params;
  if (!/^[0-9a-f-]{36}$/.test(photo)) throw errors.notFound("Foto tidak ditemukan.");
  const img = await myComplaintPhoto(warga, parseId(id), photo);
  return privateImageResponse(img.buffer, img.type);
});
