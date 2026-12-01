import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { assertTrustedOrigin, clearRefreshCookie, revokeSessionFromCookie } from "@/lib/auth/session";
import { actorFrom, audit } from "@/lib/audit";

// POST /api/v1/auth/logout — cabut sesi aktif dan hapus cookie refresh.
export const POST = handler(async (req) => {
  assertTrustedOrigin(req);
  const session = await revokeSessionFromCookie(req);
  if (session) await audit(actorFrom(req, session.userId), "LOGOUT", "session", session.id);

  const res = new NextResponse(null, { status: 204 });
  clearRefreshCookie(res);
  return res;
});
