import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { updateSettingSchema } from "@/modules/finance/finance.schema";
import { getSettings, updateSettings } from "@/modules/finance/settings.service";

// GET /api/v1/finance/settings — pengaturan kas RW (Admin RW): awal pembukuan, saldo awal, rekening tujuan setoran RT.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await getSettings(user));
});

// PUT /api/v1/finance/settings — { billingStart?, openingBalance?, bankName?, accountNumber?, accountName?, paymentNote? }.
// Rekening = tujuan setoran RT. Awal pembukuan & saldo awal terkunci setelah ada bulan yang ditutup.
export const PUT = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await updateSettings(user, await parseBody(req, updateSettingSchema), actorFrom(req, user.id)));
});
