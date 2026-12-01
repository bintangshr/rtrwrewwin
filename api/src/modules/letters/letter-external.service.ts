import type { LetterFlow, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import type { AuthWarga } from "@/lib/auth/warga";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import { householdCompleteness } from "@/modules/households/household.service";
import { currentRw } from "@/modules/settings/rw-profile.service";
import { fireAndForget, notifyLetterWaiting } from "@/modules/notifications/staff-notification.service";
import { assertValidSourcePdf, stampExternalPdf, loadSignaturePng } from "./letter-external-pdf";
import type { LetterForRender } from "./letter.render";

const letterCode = (code: number) => `SRT-${String(code).padStart(6, "0")}`;

export const MAX_SOURCE_PDF_BYTES = 10 * 1024 * 1024;

const FLOW_META: Record<LetterFlow, { name: string; description: string }> = {
  RT_RW: {
    name: "TTD dokumen PDF · RT & RW",
    description: "Unggah form PDF (mis. Disdukcapil); ditandatangani Ketua RT lalu RW.",
  },
  RT_ONLY: {
    name: "TTD dokumen PDF · RT saja",
    description: "Unggah form PDF; cukup ditandatangani Ketua RT.",
  },
  RW_ONLY: {
    name: "TTD dokumen PDF · RW saja",
    description: "Unggah form PDF; cukup ditandatangani pengurus RW.",
  },
};

/** Pastikan template sistem EXTERNAL_PDF untuk flow ini ada di RW pemohon. */
async function ensureExternalTemplate(rwId: string, flow: LetterFlow) {
  const meta = FLOW_META[flow];
  const existing = await prisma.letterTemplate.findFirst({
    where: { rwId, source: "EXTERNAL_PDF", flow, deletedAt: null },
    orderBy: { createdAt: "asc" },
  });
  if (existing) {
    if (!existing.active) {
      throw new ApiError(
        422,
        "TEMPLATE_INACTIVE",
        "Layanan TTD dokumen PDF untuk alur ini sedang dinonaktifkan pengurus. Hubungi pengurus RW.",
      );
    }
    return existing;
  }
  return prisma.letterTemplate.create({
    data: {
      rwId,
      name: meta.name,
      description: meta.description,
      source: "EXTERNAL_PDF",
      flow,
      active: true,
      variables: [],
      fields: [],
    },
  });
}

async function storeSourcePdf(file: UploadedFile): Promise<string> {
  if (file.buffer.length > MAX_SOURCE_PDF_BYTES) {
    throw new ApiError(422, "FILE_TOO_LARGE", "PDF maksimal 10 MB.");
  }
  await assertValidSourcePdf(file.buffer);
  return putPrivateFile("letter", file.buffer);
}

/**
 * Ajukan permohonan TTD atas PDF eksternal.
 * Multipart: `flow` (RT_RW|RT_ONLY|RW_ONLY), `file` (PDF), `note?`.
 */
export async function submitExternalLetter(
  warga: AuthWarga,
  flow: LetterFlow,
  file: UploadedFile,
  note: string | undefined,
  actor: Actor,
) {
  const completeness = await householdCompleteness(warga.householdId);
  if (!completeness.complete) {
    throw new ApiError(422, "HOUSEHOLD_INCOMPLETE", `Lengkapi data keluarga dulu: ${completeness.missing.map((m) => m.label).join(", ")}.`, {
      missing: completeness.missing,
    });
  }
  if (!FLOW_META[flow]) throw new ApiError(422, "INVALID_FLOW", "Pilih penandatangan: RT & RW, RT saja, atau RW saja.");

  const rw = await currentRw();
  const template = await ensureExternalTemplate(rw.id, flow);
  const sourcePdfKey = await storeSourcePdf(file);
  const data: Record<string, string> = {
    ...(note?.trim() ? { note: note.trim().slice(0, 500) } : {}),
    fileName: file.name.replace(/^.*[\\/]/, "").slice(0, 120) || "dokumen.pdf",
  };

  try {
    const created = await prisma.$transaction(async (tx) => {
      const l = await tx.letterRequest.create({
        data: {
          templateId: template.id,
          householdId: warga.householdId,
          rtId: warga.rtId,
          data,
          sourcePdfKey,
          attachments: [],
          status: flow === "RW_ONLY" ? "WAIT_RW" : "WAIT_RT",
        },
      });
      await tx.letterEvent.create({ data: { requestId: l.id, action: "SUBMIT" } });
      await tx.letterTemplate.update({ where: { id: template.id }, data: { usageCount: { increment: 1 } } });
      await audit(actor, "LETTER_SUBMIT", "letter_request", l.id, { template: template.name, externalPdf: true }, tx);
      return l.id;
    });
    fireAndForget(() => notifyLetterWaiting(created));
    return created;
  } catch (e) {
    await deletePrivateFile(sourcePdfKey);
    throw e;
  }
}

/** Ganti PDF saat surat dikembalikan (REVISION_CITIZEN), khusus EXTERNAL_PDF. */
export async function resubmitExternalLetter(
  warga: AuthWarga,
  id: string,
  file: UploadedFile | null,
  note: string | undefined,
  actor: Actor,
) {
  const current = await prisma.letterRequest.findFirst({
    where: { id, householdId: warga.householdId },
    include: { template: true },
  });
  if (!current) throw errors.notFound("Surat tidak ditemukan.");
  if (current.template.source !== "EXTERNAL_PDF") {
    throw new ApiError(422, "NOT_EXTERNAL", "Surat ini bukan permohonan TTD dokumen PDF.");
  }
  if (current.status !== "REVISION_CITIZEN") {
    throw new ApiError(422, "NOT_EDITABLE", "Surat ini sedang diproses dan tidak bisa diubah.");
  }

  const sourcePdfKey = file ? await storeSourcePdf(file) : null;
  const prevData = (current.data ?? {}) as Record<string, string>;
  const data: Record<string, string> = {
    ...prevData,
    ...(note !== undefined ? (note.trim() ? { note: note.trim().slice(0, 500) } : { note: "" }) : {}),
    ...(file ? { fileName: file.name.replace(/^.*[\\/]/, "").slice(0, 120) || "dokumen.pdf" } : {}),
  };
  if (data.note === "") delete data.note;

  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.letterRequest.updateMany({
        where: { id, status: "REVISION_CITIZEN", version: current.version },
        data: {
          data,
          ...(sourcePdfKey && { sourcePdfKey }),
          status: current.template.flow === "RW_ONLY" ? "WAIT_RW" : "WAIT_RT",
          version: { increment: 1 },
        },
      });
      if (count === 0) throw errors.conflict();
      await tx.letterEvent.create({ data: { requestId: id, action: "RESUBMIT" } });
      await audit(actor, "LETTER_RESUBMIT", "letter_request", id, { externalPdf: true }, tx);
    });
    if (sourcePdfKey && current.sourcePdfKey) await deletePrivateFile(current.sourcePdfKey);
    fireAndForget(() => notifyLetterWaiting(id));
    return id;
  } catch (e) {
    if (sourcePdfKey) await deletePrivateFile(sourcePdfKey);
    throw e;
  }
}

type StoredPlacement = {
  rt?: { nx: number; ny: number; page?: number; scale?: number };
  rw?: { nx: number; ny: number; page?: number; scale?: number };
  stamp?: { nx: number; ny: number; scale?: number };
};

/** Bangun PDF bertanda tangan dari sourcePdfKey (final atau pratinjau). */
export async function buildExternalPdfDocument(letter: LetterForRender, mode: "preview" | "final"): Promise<Buffer> {
  if (!letter.sourcePdfKey) throw new Error("Surat eksternal tanpa PDF sumber.");
  const sourcePdf = await getPrivateFile(letter.sourcePdfKey);
  const stampKey = (await currentRw()).stampKey;
  const placed = (letter.signPlacement ?? null) as StoredPlacement | null;
  return stampExternalPdf({
    sourcePdf,
    flow: letter.template.flow,
    rtPng: await loadSignaturePng(letter.rtSignature?.imageKey),
    rwPng: await loadSignaturePng(letter.rwSignature?.imageKey),
    stampPng: letter.rwSignature && stampKey ? await getPrivateFile(stampKey) : null,
    rtName: letter.rtSignedBy?.name,
    rwName: letter.rwSignedBy?.name,
    verifyHash: mode === "final" ? letter.verifyHash : null,
    number: mode === "final" ? letter.number : null,
    rtPlacement: placed?.rt ?? null,
    rwPlacement: placed?.rw ?? null,
    stampPlacement: placed?.stamp ?? null,
  });
}

export async function readSourcePdf(where: Prisma.LetterRequestWhereInput) {
  const l = await prisma.letterRequest.findFirst({
    where,
    include: { template: { select: { name: true, source: true } } },
  });
  if (!l || l.template.source !== "EXTERNAL_PDF" || !l.sourcePdfKey) {
    throw errors.notFound("PDF sumber tidak ditemukan.");
  }
  const data = (l.data ?? {}) as Record<string, string>;
  const name = data.fileName || `Sumber ${letterCode(l.code)}.pdf`;
  return {
    buffer: await getPrivateFile(l.sourcePdfKey),
    type: "application/pdf" as const,
    name: name.endsWith(".pdf") ? name : `${name}.pdf`,
  };
}
