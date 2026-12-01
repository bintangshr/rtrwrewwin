import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { privateImageResponse } from "@/lib/image";
import { parseId } from "@/lib/validation";
import { announcementImage } from "@/modules/announcements/announcement.service";

// GET /api/v1/announcements/:id/image
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const img = await announcementImage(user, parseId((await params).id));
  return privateImageResponse(img.buffer, img.type);
});
