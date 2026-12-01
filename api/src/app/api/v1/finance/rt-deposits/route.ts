import { NextResponse } from "next/server";
import { handler, errors } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { hit } from "@/lib/rate-limit";
import { readMultipart } from "@/lib/upload";
import { parseQuery } from "@/lib/validation";
import { MAX_PROOF_BYTES } from "@/modules/finance/finance.common";
import { myDepositsQuery, submitDepositSchema } from "@/modules/finance/finance.schema";
import { myDeposits, submitDeposit } from "@/modules/finance/deposit.service";

// GET /api/v1/finance/rt-deposits?status=&page= — riwayat setoran RT ini ke RW.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await myDeposits(user, parseQuery(req, myDepositsQuery)));
});

// POST /api/v1/finance/rt-deposits — kirim setoran (multipart): items (JSON [{ dueId, period }]), paidAt (YYYY-MM-DD),
// method (CASH|TRANSFER), note?, file (bukti JPG/PNG/PDF ≤ 5 MB; wajib untuk transfer). Menunggu verifikasi RW. Maks. 10 per jam.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  if (!hit(`rt-deposit:${user.id}`, 10, 60 * 60_000)) throw errors.tooManyRequests();
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_PROOF_BYTES, fileRequired: false });
  const input = submitDepositSchema.parse(fields);
  return NextResponse.json(await submitDeposit(user, input, file, actorFrom(req, user.id)), { status: 201 });
});
