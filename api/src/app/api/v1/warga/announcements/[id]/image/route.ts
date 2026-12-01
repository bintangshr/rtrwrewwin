import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { privateImageResponse } from "@/lib/image";
import { parseId } from "@/lib/validation";
import { myAnnouncementImage } from "@/modules/announcements/announcement-warga.service";

// GET /api/v1/warga/announcements/:id/image
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const warga = await requireWarga(req);
  const img = await myAnnouncementImage(warga, parseId((await params).id));
  return privateImageResponse(img.buffer, img.type);
});
