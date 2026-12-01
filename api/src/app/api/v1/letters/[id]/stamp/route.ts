import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { privateImageResponse } from "@/lib/image";
import { parseId } from "@/lib/validation";
import { signStamp } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/stamp — gambar cap RW (PNG) untuk digeser di pratinjau saat TTD RW (Ketua / Sekretaris RW).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return privateImageResponse(await signStamp(user, parseId((await params).id)), "image/png");
});
