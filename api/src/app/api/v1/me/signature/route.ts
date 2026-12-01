import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { SIGNATURE_RULES, readImageDataUrl, readImageUpload } from "@/lib/image";
import { drawnSignatureSchema } from "@/modules/account/account.schema";
import { getSignature, removeSignature, setSignature } from "@/modules/account/account.service";

// GET /api/v1/me/signature — status tanda tangan aktif.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await getSignature(user));
});

// PUT /api/v1/me/signature — simpan tanda tangan (PNG maks. 1 MB), dua cara:
//  • multipart/form-data, field "file"          → source UPLOAD
//  • JSON { "dataUrl": "data:image/png;base64,…" } → source DRAW (hasil kanvas)
export const PUT = handler(async (req) => {
  const user = await requireUser(req);
  const isUpload = req.headers.get("content-type")?.startsWith("multipart/form-data");
  const { buffer } = isUpload
    ? await readImageUpload(req, SIGNATURE_RULES)
    : readImageDataUrl((await parseBody(req, drawnSignatureSchema)).dataUrl, SIGNATURE_RULES);
  return NextResponse.json(await setSignature(user, buffer, isUpload ? "UPLOAD" : "DRAW", actorFrom(req, user.id)));
});

// DELETE /api/v1/me/signature — hapus tanda tangan aktif.
export const DELETE = handler(async (req) => {
  const user = await requireUser(req);
  await removeSignature(user, actorFrom(req, user.id));
  return new NextResponse(null, { status: 204 });
});
