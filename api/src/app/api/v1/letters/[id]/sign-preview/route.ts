import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { letterFileResponse } from "@/modules/letters/file-response";
import { signPreview } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/sign-preview — surat template (.docx) untuk dialog geser TTD: posisi TTD yang akan
// dibubuhkan (dan cap saat tahap RW) ditandai teks [[TTD_RT]] / [[TTD_RW]] / [[CAP_RW]]. Geser dikirim sebagai `layout` di /sign.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return letterFileResponse(await signPreview(user, parseId((await params).id)));
});
