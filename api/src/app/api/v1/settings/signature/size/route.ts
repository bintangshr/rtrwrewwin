import { NextResponse } from "next/server";
import { z } from "zod";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { requireRwFull } from "@/lib/rbac";
import { actorFrom } from "@/lib/audit";
import { parseBody } from "@/lib/validation";
import { SIGNATURE_SIZE, updateSignatureSize } from "@/modules/settings/letter-settings.service";

const cm = (label: string, { min, max }: { min: number; max: number }) =>
  z.coerce
    .number(`${label} harus berupa angka.`)
    .min(min, `${label} minimal ${min} cm.`)
    .max(max, `${label} maksimal ${max} cm.`)
    .transform((v) => Math.round(v * 10) / 10);

const body = z
  .object({
    signatureHeightCm: cm("Tinggi tanda tangan", SIGNATURE_SIZE.signatureHeightCm),
    stampSizeCm: cm("Ukuran cap", SIGNATURE_SIZE.stampSizeCm),
    signatureOffsetXCm: cm("Geser tanda tangan (kiri/kanan)", SIGNATURE_SIZE.offsetCm),
    signatureOffsetYCm: cm("Geser tanda tangan (atas/bawah)", SIGNATURE_SIZE.offsetCm),
    stampOffsetXCm: cm("Geser cap (kiri/kanan)", SIGNATURE_SIZE.offsetCm),
    stampOffsetYCm: cm("Geser cap (atas/bawah)", SIGNATURE_SIZE.offsetCm),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

// PUT /api/v1/settings/signature/size — ukuran & posisi TTD (RT & RW) dan cap RW di surat (semua field opsional):
// { signatureHeightCm, stampSizeCm, signatureOffsetXCm, signatureOffsetYCm, stampOffsetXCm, stampOffsetYCm }.
// Geser = dari titik penanda di template (+ kanan / bawah). Dibulatkan 0,1 cm. Berlaku untuk dokumen yang dibuat
// setelahnya (surat lama bisa "buat ulang dokumen"). Khusus Admin RW.
export const PUT = handler(async (req) => {
  const user = await requireUser(req);
  requireRwFull(user);
  const input = await parseBody(req, body);
  return NextResponse.json(await updateSignatureSize(input, actorFrom(req, user.id)));
});
