import { NextResponse } from "next/server";
import { z } from "zod";
import { handler } from "@/lib/errors";
import { revokeSessionToken } from "@/lib/auth/session";
import { actorFrom, audit } from "@/lib/audit";
import { parseBody } from "@/lib/validation";

const body = z.object({ refreshToken: z.string().trim().min(1).max(256) }).strict();

// POST /api/v1/auth/mobile/logout — { refreshToken }: cabut sesi aplikasi pengurus.
export const POST = handler(async (req) => {
  const { refreshToken } = await parseBody(req, body);
  const session = await revokeSessionToken(refreshToken);
  if (session) await audit(actorFrom(req, session.userId), "LOGOUT", "session", session.id);
  return new NextResponse(null, { status: 204 });
});
