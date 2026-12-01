import { NextResponse } from "next/server";
import { z } from "zod";
import { handler } from "@/lib/errors";
import { tokenBody } from "@/lib/auth/session";
import { staffLogin, staffLoginSchema } from "@/lib/auth/staff-login";
import { parseBody } from "@/lib/validation";

const body = staffLoginSchema.extend({
  deviceName: z.string().trim().max(80).optional().transform((v) => v || null),
});

// POST /api/v1/auth/mobile/login — login pengurus dari aplikasi: { identifier, password, deviceName? }
// → { accessToken, refreshToken, user } tanpa cookie. Batas percobaan & audit sama dengan /auth/login.
export const POST = handler(async (req) => {
  const { identifier, password, deviceName } = await parseBody(req, body);
  const { accessToken, refreshToken, me } = await staffLogin(req, identifier, password, "mobile", deviceName);
  return NextResponse.json({ ...tokenBody(accessToken), refreshToken, user: me });
});
