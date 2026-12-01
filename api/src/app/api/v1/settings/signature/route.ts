import { NextResponse } from "next/server";
import { z } from "zod";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { letterNumberFormatSchema } from "@/modules/settings/letter-number";
import { getLetterSettings, updateLetterNumberFormat } from "@/modules/settings/letter-settings.service";

const body = z.object({ letterNumberFormat: letterNumberFormatSchema }).strict();

// GET /api/v1/settings/signature — format nomor surat (+ contoh) & status cap RW. Khusus Admin RW.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  return NextResponse.json(await getLetterSettings());
});

// PUT /api/v1/settings/signature — ubah format nomor surat { letterNumberFormat }.
export const PUT = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const { letterNumberFormat } = await parseBody(req, body);
  return NextResponse.json(await updateLetterNumberFormat(letterNumberFormat, actorFrom(req, user.id)));
});
