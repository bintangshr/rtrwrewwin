import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { readMultipart } from "@/lib/upload";
import { parseId } from "@/lib/validation";
import { updateAnnouncementSchema } from "@/modules/announcements/announcement.schema";
import { deleteAnnouncement, getAnnouncement, MAX_IMAGE_BYTES, updateAnnouncement } from "@/modules/announcements/announcement.service";

type Params = { id: string };

// GET /api/v1/announcements/:id
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await getAnnouncement(user, parseId((await params).id)));
});

// PATCH /api/v1/announcements/:id — ubah (multipart): version, title?, body?, removeImage ("true"), file (gambar pengganti).
// Hanya pembuat (Admin RW untuk pengumuman RW, pengurus RT terkait untuk pengumuman RT). Penerima tidak bisa diubah.
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_IMAGE_BYTES, fileRequired: false });
  const input = updateAnnouncementSchema.parse(fields);
  return NextResponse.json(await updateAnnouncement(user, id, input, file, actorFrom(req, user.id)));
});

// DELETE /api/v1/announcements/:id — pembuat, atau Admin RW (moderasi pengumuman RT).
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  await deleteAnnouncement(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
