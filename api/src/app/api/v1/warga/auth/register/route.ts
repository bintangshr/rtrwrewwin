import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { hit } from "@/lib/rate-limit";
import { requestMeta } from "@/lib/request";
import { parseBody } from "@/lib/validation";
import { registerSchema } from "@/modules/households/household.schema";
import { wargaRegister } from "@/modules/warga/warga.service";

// POST /api/v1/warga/auth/register — PUBLIK. Daftar dari aplikasi: { headName, nik, phone, rtId, password }
// → langsung login (respons sama seperti login, approval: "PENDING"). Fitur selain profil & kelengkapan data
// terbuka setelah disetujui pengurus RT. Maks. 5 per jam per IP.
export const POST = handler(async (req) => {
  if (!hit(`register:${requestMeta(req).ip ?? "unknown"}`, 5, 60 * 60_000)) throw errors.tooManyRequests();
  const input = await parseBody(req, registerSchema);
  return NextResponse.json(await wargaRegister(req, input), { status: 201 });
});
