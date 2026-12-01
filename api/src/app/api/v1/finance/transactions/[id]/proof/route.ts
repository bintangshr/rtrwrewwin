import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { proofResponse } from "@/modules/finance/file-response";
import { transactionProof } from "@/modules/finance/cash.service";

// GET /api/v1/finance/transactions/:id/proof
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return proofResponse(await transactionProof(user, parseId((await params).id)));
});
