import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { detectImageType, LOGO_RULES, privateImageResponse, readImageUpload } from "@/lib/image";
import { readRwLogo, setRwLogo } from "@/modules/settings/rw-profile.service";

// GET /api/v1/settings/profile/logo — logo RW (semua pengurus; tampil di dashboard).
export const GET = handler(async (req) => {
  await requireUser(req);
  const buffer = await readRwLogo();
  return privateImageResponse(buffer, detectImageType(buffer) ?? "image/png");
});

// PUT /api/v1/settings/profile/logo — unggah logo RW (multipart, field "file", JPG/PNG maks. 1 MB). Khusus Admin RW.
export const PUT = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const { buffer } = await readImageUpload(req, LOGO_RULES);
  return NextResponse.json(await setRwLogo(buffer, actorFrom(req, user.id)));
});
