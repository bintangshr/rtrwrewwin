import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { setRefreshCookie, tokenBody } from "@/lib/auth/session";
import { staffLogin, staffLoginSchema } from "@/lib/auth/staff-login";
import { parseBody } from "@/lib/validation";

// POST /api/v1/auth/login — login dashboard dengan username atau HP + password (refresh token di cookie).
// Aplikasi mobile memakai /auth/mobile/login.
export const POST = handler(async (req) => {
  const { identifier, password } = await parseBody(req, staffLoginSchema);
  const { accessToken, refreshToken, me } = await staffLogin(req, identifier, password, "web");
  const res = NextResponse.json({ ...tokenBody(accessToken), user: me });
  setRefreshCookie(res, refreshToken);
  return res;
});
