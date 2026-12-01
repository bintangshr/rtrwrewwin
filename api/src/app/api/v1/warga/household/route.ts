import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { parseBody } from "@/lib/validation";
import { requireWarga, wargaActorFrom } from "@/lib/auth/warga";
import { wargaUpdateHouseholdSchema } from "@/modules/households/household.schema";
import { assertWargaMayEditHousehold, findHouseholdForWarga, updateHousehold } from "@/modules/households/household.service";

// PATCH /api/v1/warga/household — warga melengkapi data KK sendiri
// { kkNumber, headDob, job, houseNo, street, residenceStatus, rental }. NIK, nama, & no. HP hanya diubah RT.
export const PATCH = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true, householdData: true });
  const input = await parseBody(req, wargaUpdateHouseholdSchema);
  return NextResponse.json(
    await updateHousehold(warga.householdId, input, wargaActorFrom(req, warga), async (tx) => {
      const h = await findHouseholdForWarga(tx, warga.householdId);
      assertWargaMayEditHousehold(h);
      return h;
    }),
  );
});
