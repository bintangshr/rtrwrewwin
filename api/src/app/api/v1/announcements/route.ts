import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { readMultipart } from "@/lib/upload";
import { parseQuery } from "@/lib/validation";
import { createAnnouncementSchema, listAnnouncementsQuery } from "@/modules/announcements/announcement.schema";
import { createAnnouncement, listAnnouncements, MAX_IMAGE_BYTES } from "@/modules/announcements/announcement.service";

// GET /api/v1/announcements?from=RW|RT&rtId=&q=&page=&pageSize=
// Admin RW: semua. Admin RT: pengumuman RT-nya + pengumuman RW untuk RT-nya. meta.canSend = boleh menerbitkan.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listAnnouncements(user, parseQuery(req, listAnnouncementsQuery)));
});

// POST /api/v1/announcements — terbitkan (multipart): title, body, targetAll ("true"), rtIds ("id1,id2"), file (gambar opsional JPG/PNG ≤ 5 MB).
// Admin RT (izin "Kirim pengumuman RT"): penerima selalu RT-nya sendiri.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_IMAGE_BYTES, fileRequired: false });
  const input = createAnnouncementSchema.parse(fields);
  return NextResponse.json(await createAnnouncement(user, input, file, actorFrom(req, user.id)), { status: 201 });
});
