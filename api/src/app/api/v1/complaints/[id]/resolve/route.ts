import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { readMultipartFiles } from "@/lib/upload";
import { parseId } from "@/lib/validation";
import { resolveSchema } from "@/modules/complaints/complaint.schema";
import { MAX_PHOTO_BYTES, MAX_PHOTOS, resolveComplaint } from "@/modules/complaints/complaint.service";

// POST /api/v1/complaints/:id/resolve — multipart: version, note (wajib), files (foto bukti opsional, maks. 3 JPG/PNG ≤ 5 MB).
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { files, fields } = await readMultipartFiles(req, { maxFiles: MAX_PHOTOS, maxBytesPerFile: MAX_PHOTO_BYTES });
  const { version, note } = resolveSchema.parse(fields);
  return NextResponse.json(await resolveComplaint(user, id, version, note, files, actorFrom(req, user.id)));
});
