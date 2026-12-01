import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseId } from "@/lib/validation";
import { signLayout } from "@/modules/letters/letter.service";

// GET /api/v1/letters/:id/sign-layout — { signatureHeightCm, signatureWidthCm, stampSizeCm, hasStamp }.
// Ukuran asli TTD & cap untuk dialog geser PDF (kotak pratinjau = ukuran di dokumen jadi; `scale` dikalikan ukuran ini).
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  return NextResponse.json(await signLayout(user, parseId((await params).id)));
});
