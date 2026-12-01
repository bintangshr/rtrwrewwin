import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requestMeta } from "@/lib/request";
import { hit } from "@/lib/rate-limit";
import { verifyLetter } from "@/modules/letters/letter-warga.service";

// GET /api/v1/verify/:hash — PUBLIK (dari QR di surat). Menyatakan keabsahan surat tanpa membuka data pribadi.
export const GET = handler<{ hash: string }>(async (req, { params }) => {
  if (!hit(`verify:${requestMeta(req).ip}`, 60, 60_000)) throw errors.tooManyRequests();
  const result = await verifyLetter((await params).hash.toLowerCase());
  return NextResponse.json(result, { status: result.valid ? 200 : 404, headers: { "Cache-Control": "no-store" } });
});
