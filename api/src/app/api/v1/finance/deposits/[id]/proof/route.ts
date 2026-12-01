import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { proofResponse } from "@/modules/finance/file-response";
import { depositProof } from "@/modules/finance/deposit.service";

// GET /api/v1/finance/deposits/:id/proof — bukti setoran (gambar tampil langsung, PDF diunduh).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return proofResponse(await depositProof(user, parseId((await params).id)));
});
