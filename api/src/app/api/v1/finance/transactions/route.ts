import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { readMultipart } from "@/lib/upload";
import { parseQuery } from "@/lib/validation";
import { MAX_PROOF_BYTES } from "@/modules/finance/finance.common";
import { createTransactionSchema, listTransactionsQuery } from "@/modules/finance/finance.schema";
import { createTransaction, listTransactions } from "@/modules/finance/cash.service";

// GET /api/v1/finance/transactions?period=YYYY-MM&type=IN|OUT&q=&page= — kas RW; meta berisi total masuk/keluar.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listTransactions(user, parseQuery(req, listTransactionsQuery)));
});

// POST /api/v1/finance/transactions — multipart: type (IN|OUT), amount, description, date (YYYY-MM-DD), file (bukti opsional JPG/PNG/PDF ≤ 5 MB).
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const { file, fields } = await readMultipart(req, { maxBytes: MAX_PROOF_BYTES, fileRequired: false });
  const input = createTransactionSchema.parse(fields);
  return NextResponse.json(await createTransaction(user, input, file, actorFrom(req, user.id)), { status: 201 });
});
