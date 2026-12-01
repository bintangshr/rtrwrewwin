import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { proofResponse } from "@/modules/finance/file-response";
import { myDepositProof } from "@/modules/finance/deposit.service";

// GET /api/v1/finance/rt-deposits/:id/proof — bukti setoran RT ini.
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return proofResponse(await myDepositProof(user, parseId((await params).id)));
});
