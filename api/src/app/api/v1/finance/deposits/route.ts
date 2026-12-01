import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { readMultipart } from "@/lib/upload";
import { parseQuery } from "@/lib/validation";
import { MAX_PROOF_BYTES } from "@/modules/finance/finance.common";
import { listDepositsQuery, recordDepositSchema } from "@/modules/finance/finance.schema";
import { listDeposits, recordDeposit } from "@/modules/finance/deposit.service";

// GET /api/v1/finance/deposits?rtId=&dueId=&status=PENDING|RECORDED|REJECTED|CANCELLED|VOID&page= — riwayat setoran RT; status=PENDING = antrean verifikasi (meta.pending = jumlahnya).
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listDeposits(user, parseQuery(req, listDepositsQuery)));
});

// POST /api/v1/finance/deposits — catat setoran RT (multipart): rtId, items (JSON [{ dueId, period }]), paidAt (YYYY-MM-DD),
// method (CASH|TRANSFER), note?, file (bukti opsional JPG/PNG/PDF ≤ 5 MB). Langsung lunas & masuk kas RW.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_PROOF_BYTES, fileRequired: false });
  const input = recordDepositSchema.parse(fields);
  return NextResponse.json(await recordDeposit(user, input, file, actorFrom(req, user.id)), { status: 201 });
});
