import { NextResponse } from "next/server";
import { z } from "zod";
import { handler } from "@/lib/errors";
import { rotateSessionToken, tokenBody } from "@/lib/auth/session";
import { loadAuthUser } from "@/lib/auth/current-user";
import { parseBody } from "@/lib/validation";

const body = z.object({ refreshToken: z.string().trim().min(1).max(256) }).strict();

// POST /api/v1/auth/mobile/refresh — { refreshToken } → { accessToken, refreshToken } (dirotasi).
// Refresh token lama yang dipakai ulang mencabut sesinya.
export const POST = handler(async (req) => {
  const { refreshToken: current } = await parseBody(req, body);
  const { session, accessToken, refreshToken } = await rotateSessionToken(req, current);
  await loadAuthUser(session.userId, session.id); // tolak bila akun sudah nonaktif
  return NextResponse.json({ ...tokenBody(accessToken), refreshToken });
});
