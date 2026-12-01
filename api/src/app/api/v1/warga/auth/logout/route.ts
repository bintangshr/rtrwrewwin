import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { revokeWargaSession, wargaActorFrom } from "@/lib/auth/warga";
import { wargaRefreshSchema } from "@/modules/warga/warga.schema";

// POST /api/v1/warga/auth/logout — { refreshToken } → cabut sesi.
export const POST = handler(async (req) => {
  const { refreshToken } = await parseBody(req, wargaRefreshSchema);
  const session = await revokeWargaSession(refreshToken);
  if (session) await audit(wargaActorFrom(req, { accountId: session.accountId }), "WARGA_LOGOUT", "warga_session", session.id);
  return new NextResponse(null, { status: 204 });
});
