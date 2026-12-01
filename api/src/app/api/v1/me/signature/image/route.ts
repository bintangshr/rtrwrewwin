import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { privateImageResponse } from "@/lib/image";
import { readSignatureImage } from "@/modules/account/account.service";

// GET /api/v1/me/signature/image — gambar tanda tangan sendiri (PNG).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return privateImageResponse(await readSignatureImage(user), "image/png");
});
