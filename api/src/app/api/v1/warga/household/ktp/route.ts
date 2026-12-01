import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { privateImageResponse, readImageUpload } from "@/lib/image";
import { assertWargaMayEditHousehold, findHouseholdForWarga, readKtp, setKtp } from "@/modules/households/household.service";

// GET /api/v1/warga/household/ktp — warga melihat foto KTP-nya sendiri.
export const GET = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true, householdData: true });
  const h = await findHouseholdForWarga(prisma, warga.householdId);
  assertWargaMayEditHousehold(h);
  const { buffer, type } = await readKtp(h);
  return privateImageResponse(buffer, type);
});

// PUT /api/v1/warga/household/ktp — unggah foto KTP kepala keluarga (multipart, field "file", JPG/PNG maks. 5 MB).
export const PUT = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true, householdData: true });
  const { buffer } = await readImageUpload(req);
  return NextResponse.json(
    await setKtp(warga.householdId, buffer, wargaActorFrom(req, warga), async (tx) => {
      const h = await findHouseholdForWarga(tx, warga.householdId);
      assertWargaMayEditHousehold(h);
      return h;
    }),
  );
});
