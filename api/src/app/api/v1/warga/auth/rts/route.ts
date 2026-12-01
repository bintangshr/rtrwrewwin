import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { hit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { publicRtList } from "@/modules/warga/warga.service";

// GET /api/v1/warga/auth/rts — PUBLIK. Pilihan RT untuk formulir daftar (tanpa data pengurus/warga).
export const GET = handler(async (req) => {
  if (!hit(`rts:${requestMeta(req).ip ?? "unknown"}`, 60, 60_000)) throw errors.tooManyRequests();
  return NextResponse.json(await publicRtList());
});
