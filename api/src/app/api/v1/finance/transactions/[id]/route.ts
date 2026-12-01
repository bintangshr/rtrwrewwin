import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { readMultipart } from "@/lib/upload";
import { parseId } from "@/lib/validation";
import { MAX_PROOF_BYTES } from "@/modules/finance/finance.common";
import { updateTransactionSchema } from "@/modules/finance/finance.schema";
import { deleteTransaction, updateTransaction } from "@/modules/finance/cash.service";

type Params = { id: string };

// PATCH /api/v1/finance/transactions/:id — multipart: version, type?, amount?, description?, date?, removeProof ("true"), file (bukti pengganti).
// Hanya transaksi manual di bulan yang belum ditutup.
export const PATCH = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_PROOF_BYTES, fileRequired: false });
  const input = updateTransactionSchema.parse(fields);
  return NextResponse.json(await updateTransaction(user, id, input, file, actorFrom(req, user.id)));
});

// DELETE /api/v1/finance/transactions/:id
export const DELETE = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  await deleteTransaction(user, parseId((await params).id), actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
