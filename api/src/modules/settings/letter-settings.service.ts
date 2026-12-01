import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import { LETTER_NUMBER_TOKENS, formatLetterNumber } from "./letter-number";
import { currentRw } from "./rw-profile.service";

// Setting → Tanda tangan (bagian Admin RW): cap RW, format nomor surat, dan ukuran TTD & cap di surat.

/** Batas ukuran agar TTD & cap tidak terlalu kecil / besar di kertas A4. Lebar TTD maks. = tinggi × rasio. */
export const SIGNATURE_SIZE = {
  signatureHeightCm: { min: 1, max: 4, default: 1.8 },
  stampSizeCm: { min: 1.5, max: 5, default: 2.6 },
  /** Geser dari titik penanda di template (cm); + = ke kanan / ke bawah. */
  offsetCm: { min: -3, max: 3, default: 0 },
  signatureWidthRatio: 2.8,
} as const;

type Placement = {
  signatureHeightCm: number;
  stampSizeCm: number;
  signatureOffsetXCm: number;
  signatureOffsetYCm: number;
  stampOffsetXCm: number;
  stampOffsetYCm: number;
};

function view(rw: { letterNumberFormat: string; stampKey: string | null; updatedAt: Date } & Placement) {
  return {
    letterNumberFormat: rw.letterNumberFormat,
    letterNumberExample: formatLetterNumber(rw.letterNumberFormat, { sequence: 7, date: new Date(), rtCode: "RT 01" }),
    letterNumberTokens: LETTER_NUMBER_TOKENS,
    hasStamp: Boolean(rw.stampKey),
    signatureHeightCm: rw.signatureHeightCm,
    stampSizeCm: rw.stampSizeCm,
    signatureOffsetXCm: rw.signatureOffsetXCm,
    signatureOffsetYCm: rw.signatureOffsetYCm,
    stampOffsetXCm: rw.stampOffsetXCm,
    stampOffsetYCm: rw.stampOffsetYCm,
    sizeLimits: SIGNATURE_SIZE,
    updatedAt: rw.updatedAt,
  };
}

/** Ukuran & posisi TTD (RT & RW) dan cap RW di dokumen surat. Berlaku untuk surat yang dibuat / dibuat ulang setelahnya. */
export async function updateSignatureSize(input: Partial<Placement>, actor: Actor) {
  const rw = await currentRw();
  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.rw.update({ where: { id: rw.id }, data: input });
    await audit(
      actor,
      "SIGNATURE_SIZE_UPDATE",
      "rw",
      rw.id,
      {
        from: Object.fromEntries(Object.keys(input).map((k) => [k, rw[k as keyof Placement]])),
        to: input,
      },
      tx,
    );
    return r;
  });
  return view(updated);
}

export async function getLetterSettings() {
  return view(await currentRw());
}

export async function updateLetterNumberFormat(letterNumberFormat: string, actor: Actor) {
  const rw = await currentRw();
  const updated = await prisma.$transaction(async (tx) => {
    const r = await tx.rw.update({ where: { id: rw.id }, data: { letterNumberFormat } });
    await audit(actor, "LETTER_NUMBER_FORMAT_UPDATE", "rw", rw.id, { from: rw.letterNumberFormat, to: letterNumberFormat }, tx);
    return r;
  });
  return view(updated);
}

/** Ganti cap RW. Cap lama dihapus setelah yang baru tersimpan. */
export async function setStamp(image: Buffer, actor: Actor) {
  const rw = await currentRw();
  const stampKey = await putPrivateFile("stamp", image);
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const r = await tx.rw.update({ where: { id: rw.id }, data: { stampKey } });
      await audit(actor, "STAMP_SET", "rw", rw.id, undefined, tx);
      return r;
    });
    if (rw.stampKey) await deletePrivateFile(rw.stampKey);
    return view(updated);
  } catch (err) {
    await deletePrivateFile(stampKey);
    throw err;
  }
}

export async function readStamp() {
  const rw = await currentRw();
  if (!rw.stampKey) throw errors.notFound("Cap RW belum diunggah.");
  return getPrivateFile(rw.stampKey);
}
