import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { SIGNATURE_RULES, privateImageResponse, readImageUpload } from "@/lib/image";
import { readStamp, setStamp } from "@/modules/settings/letter-settings.service";

// GET /api/v1/settings/signature/stamp — gambar cap RW (PNG). Khusus Admin RW.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return privateImageResponse(await readStamp(), "image/png");
});

// PUT /api/v1/settings/signature/stamp — unggah cap RW (multipart, field "file", PNG maks. 1 MB).
export const PUT = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const { buffer } = await readImageUpload(req, SIGNATURE_RULES);
  return NextResponse.json(await setStamp(buffer, actorFrom(req, user.id)));
});
