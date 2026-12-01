import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { parseBody } from "@/lib/validation";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { membersSchema } from "@/modules/households/household.schema";
import { assertWargaMayEditHousehold, findHouseholdForWarga, replaceMembers } from "@/modules/households/household.service";

// PUT /api/v1/warga/household/members — warga mengisi daftar anggota keluarga (tanpa NIK).
export const PUT = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true, householdData: true });
  const input = await parseBody(req, membersSchema);
  return NextResponse.json(
    await replaceMembers(warga.householdId, input, wargaActorFrom(req, warga), async (tx) => {
      const h = await findHouseholdForWarga(tx, warga.householdId);
      assertWargaMayEditHousehold(h);
      return h;
    }),
  );
});
