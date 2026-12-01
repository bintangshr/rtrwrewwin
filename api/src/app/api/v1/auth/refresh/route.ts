import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import {
  assertTrustedOrigin,
  REFRESH_COOKIE,
  rotateSession,
  setRefreshCookie,
  tokenBody,
} from "@/lib/auth/session";
import { loadAuthUser } from "@/lib/auth/current-user";

// POST /api/v1/auth/refresh — perpanjang token akses memakai cookie refresh (dirotasi).
// Tanpa cookie: 200 + accessToken null (bukan 401) agar halaman /login tidak merah di konsol.
export const POST = handler(async (req) => {
  assertTrustedOrigin(req);
  if (!req.cookies.get(REFRESH_COOKIE)?.value) {
    return NextResponse.json({ accessToken: null, tokenType: "Bearer", expiresIn: 0 });
  }
  const { session, accessToken, refreshToken } = await rotateSession(req);
  await loadAuthUser(session.userId, session.id); // tolak bila akun sudah nonaktif

  const res = NextResponse.json(tokenBody(accessToken));
  setRefreshCookie(res, refreshToken);
  return res;
});
