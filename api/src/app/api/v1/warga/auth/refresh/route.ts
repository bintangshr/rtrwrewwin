import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { parseBody } from "@/lib/validation";
import { ACCESS_TOKEN_TTL_SECONDS } from "@/lib/auth/tokens";
import { rotateWargaSession } from "@/lib/auth/warga";
import { wargaRefreshSchema } from "@/modules/warga/warga.schema";

// POST /api/v1/warga/auth/refresh — { refreshToken } → pasangan token baru (refresh token lama tidak berlaku lagi).
export const POST = handler(async (req) => {
  const { refreshToken } = await parseBody(req, wargaRefreshSchema);
  const tokens = await rotateWargaSession(req, refreshToken);
  return NextResponse.json({ ...tokens, tokenType: "Bearer", expiresIn: ACCESS_TOKEN_TTL_SECONDS });
});
