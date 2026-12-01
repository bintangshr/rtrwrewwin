import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireHouseholdManager, requireIdentityViewer } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseId } from "@/lib/validation";
import { privateImageResponse, readImageUpload } from "@/lib/image";
import { fileDownloadResponse, safeFileName } from "@/lib/upload";
import { readKtpByStaff, setKtpByStaff } from "@/modules/households/household.service";

type Params = { id: string };

// GET /api/v1/households/:id/ktp — tampilkan foto KTP; ?download=1 = unduh sebagai berkas (keduanya tercatat di audit log).
export const GET = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireIdentityViewer(user);
  const download = new URL(req.url).searchParams.get("download") === "1";
  const { buffer, type, headName } = await readKtpByStaff(user, parseId((await params).id), actorFrom(req, user.id), download);
  if (download) return fileDownloadResponse(buffer, safeFileName(`KTP ${headName}`, "KTP", type === "image/png" ? ".png" : ".jpg"), type);
  return privateImageResponse(buffer, type);
});

// PUT /api/v1/households/:id/ktp — unggah foto KTP (multipart, field "file", JPG/PNG maks. 5 MB).
export const PUT = handler<Params>(async (req, { params }) => {
  const user = await requireUser(req);
  requireHouseholdManager(user);
  const id = parseId((await params).id);
  const { buffer } = await readImageUpload(req);
  return NextResponse.json(await setKtpByStaff(user, id, buffer, actorFrom(req, user.id)));
});
