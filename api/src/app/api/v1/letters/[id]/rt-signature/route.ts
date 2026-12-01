import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { privateImageResponse } from "@/lib/image";
import { parseId } from "@/lib/validation";
import { signedRtImage } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/rt-signature — gambar TTD RT yang sudah dibubuhkan (PNG, dipotong ke tinta) untuk pratinjau geser tahap RW.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return privateImageResponse(await signedRtImage(user, parseId((await params).id)), "image/png");
});
