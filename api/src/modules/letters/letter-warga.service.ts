import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import type { AuthWarga } from "@/lib/auth/warga";
import { cleanImage, detectImageType, PHOTO_RULES } from "@/lib/image";
import { deletePrivateFile, putPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import { householdCompleteness } from "@/modules/households/household.service";
import type { TemplateField } from "@/modules/letter-templates/letter-template.schema";
import { validateFieldValues } from "./letter.schema";
import { finalDocument, letterCode, type Attachment } from "./letter.service";
import { fireAndForget, notifyLetterWaiting } from "@/modules/notifications/staff-notification.service";

// Permohonan surat dari aplikasi warga: ajukan, pantau status, perbaiki saat direvisi, unduh surat jadi.

export const MAX_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

const STATUS_LABEL = {
  WAIT_RT: "Menunggu TTD RT",
  WAIT_RW: "Menunggu TTD RW",
  REVISION_CITIZEN: "Perlu diperbaiki",
  SIGNED: "Selesai",
  REJECTED: "Ditolak",
} as const;

const include = {
  template: { select: { id: true, name: true, flow: true, fields: true, source: true } },
  events: { orderBy: { createdAt: "asc" }, select: { action: true, note: true, createdAt: true } },
} satisfies Prisma.LetterRequestInclude;
type Row = Prisma.LetterRequestGetPayload<{ include: typeof include }>;

function view(l: Row) {
  const fields = l.template.fields as TemplateField[];
  const values = (l.data ?? {}) as Record<string, string>;
  const external = l.template.source === "EXTERNAL_PDF";
  // Catatan revisi/penolakan terakhir untuk ditampilkan ke warga.
  const lastNote = [...l.events].reverse().find((e) => e.action === "REVISE" || e.action === "REJECT")?.note ?? null;
  const wargaNote = values.note?.trim() || null;
  return {
    id: l.id,
    code: letterCode(l.code),
    template: {
      id: l.template.id,
      name: l.template.name,
      flow: l.template.flow,
      source: l.template.source,
    },
    kind: external ? "EXTERNAL_PDF" : "TEMPLATE",
    status: l.status,
    statusLabel: STATUS_LABEL[l.status],
    number: l.number,
    note: l.status === "REVISION_CITIZEN" || l.status === "REJECTED" ? lastNote : wargaNote,
    fields: fields.map((f) => ({ ...f, value: values[f.key] ?? "" })),
    attachments: (l.attachments as Attachment[]).map((a) => ({ name: a.name, type: a.type, size: a.size })),
    sourceFileName: external ? values.fileName ?? "dokumen.pdf" : null,
    hasSourcePdf: external && Boolean(l.sourcePdfKey),
    canEdit: l.status === "REVISION_CITIZEN",
    hasDocument: l.status === "SIGNED" && Boolean(l.docKey || l.pdfKey),
    events: l.events.map((e) => ({ action: e.action, note: e.note, at: e.createdAt })),
    createdAt: l.createdAt,
    finalizedAt: l.finalizedAt,
  };
}

export async function listMyLetters(warga: AuthWarga, page = 1, pageSize = 20) {
  const where = { householdId: warga.householdId };
  const [rows, total] = await prisma.$transaction([
    prisma.letterRequest.findMany({ where, include, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.letterRequest.count({ where }),
  ]);
  return { data: rows.map(view), meta: { page, pageSize, total } };
}

export async function getMyLetter(warga: AuthWarga, id: string) {
  const l = await prisma.letterRequest.findFirst({ where: { id, householdId: warga.householdId }, include });
  if (!l) throw errors.notFound("Surat tidak ditemukan.");
  return view(l);
}

export const myLetterDocument = (warga: AuthWarga, id: string) => finalDocument({ id, householdId: warga.householdId });

/** Lampiran: JPG/PNG (metadata dibuang) atau PDF; jenis dicek dari isi file. */
async function storeAttachments(files: UploadedFile[]): Promise<Attachment[]> {
  const stored: Attachment[] = [];
  try {
    for (const f of files) {
      let buffer = f.buffer;
      let type: string;
      if (buffer.subarray(0, 5).toString("latin1") === "%PDF-") {
        type = "application/pdf";
      } else if (detectImageType(buffer)) {
        const img = cleanImage(buffer, PHOTO_RULES);
        buffer = img.buffer;
        type = img.type;
      } else {
        throw new ApiError(422, "INVALID_ATTACHMENT", `Lampiran "${f.name}" harus berupa JPG, PNG, atau PDF.`);
      }
      const key = await putPrivateFile("attachment", buffer);
      stored.push({ key, name: f.name.replace(/^.*[\\/]/, "").slice(0, 120) || "lampiran", type, size: buffer.length });
    }
    return stored;
  } catch (e) {
    for (const a of stored) await deletePrivateFile(a.key);
    throw e;
  }
}

export async function submitLetter(warga: AuthWarga, templateId: string, rawData: unknown, files: UploadedFile[], actor: Actor) {
  // Data KK wajib lengkap sebelum mengajukan surat.
  const completeness = await householdCompleteness(warga.householdId);
  if (!completeness.complete) {
    throw new ApiError(422, "HOUSEHOLD_INCOMPLETE", `Lengkapi data keluarga dulu: ${completeness.missing.map((m) => m.label).join(", ")}.`, {
      missing: completeness.missing,
    });
  }
  const template = await prisma.letterTemplate.findFirst({ where: { id: templateId, active: true, deletedAt: null } });
  if (!template) throw new ApiError(422, "TEMPLATE_UNAVAILABLE", "Jenis surat tidak tersedia.");
  const data = validateFieldValues(template.fields as TemplateField[], rawData);

  const attachments = await storeAttachments(files);
  try {
    const created = await prisma.$transaction(async (tx) => {
      const l = await tx.letterRequest.create({
        data: {
          templateId,
          householdId: warga.householdId,
          rtId: warga.rtId,
          data,
          attachments,
          status: template.flow === "RW_ONLY" ? "WAIT_RW" : "WAIT_RT",
        },
        include,
      });
      await tx.letterEvent.create({ data: { requestId: l.id, action: "SUBMIT" } });
      await tx.letterTemplate.update({ where: { id: templateId }, data: { usageCount: { increment: 1 } } });
      await audit(actor, "LETTER_SUBMIT", "letter_request", l.id, { template: template.name }, tx);
      return tx.letterRequest.findUniqueOrThrow({ where: { id: l.id }, include });
    });
    fireAndForget(() => notifyLetterWaiting(created.id));
    return view(created);
  } catch (e) {
    for (const a of attachments) await deletePrivateFile(a.key);
    throw e;
  }
}

/**
 * Perbaiki surat yang dikembalikan (REVISION_CITIZEN) lalu ajukan ulang.
 * Isian diganti seluruhnya; lampiran diganti bila warga mengirim file baru.
 */
export async function resubmitLetter(warga: AuthWarga, id: string, rawData: unknown, files: UploadedFile[], actor: Actor) {
  const current = await prisma.letterRequest.findFirst({ where: { id, householdId: warga.householdId }, include: { template: true } });
  if (!current) throw errors.notFound("Surat tidak ditemukan.");
  if (current.status !== "REVISION_CITIZEN") throw new ApiError(422, "NOT_EDITABLE", "Surat ini sedang diproses dan tidak bisa diubah.");
  const data = validateFieldValues(current.template.fields as TemplateField[], rawData);

  const newAttachments = files.length ? await storeAttachments(files) : null;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.letterRequest.updateMany({
        where: { id, status: "REVISION_CITIZEN", version: current.version },
        data: {
          data,
          ...(newAttachments && { attachments: newAttachments }),
          status: current.template.flow === "RW_ONLY" ? "WAIT_RW" : "WAIT_RT",
          version: { increment: 1 },
        },
      });
      if (count === 0) throw errors.conflict();
      await tx.letterEvent.create({ data: { requestId: id, action: "RESUBMIT" } });
      await audit(actor, "LETTER_RESUBMIT", "letter_request", id, undefined, tx);
      return tx.letterRequest.findUniqueOrThrow({ where: { id }, include });
    });
    if (newAttachments) for (const a of current.attachments as Attachment[]) await deletePrivateFile(a.key);
    fireAndForget(() => notifyLetterWaiting(id));
    return view(updated);
  } catch (e) {
    if (newAttachments) for (const a of newAttachments) await deletePrivateFile(a.key);
    throw e;
  }
}

// ───────────── Verifikasi publik (dari QR) ─────────────

/** Nama disamarkan: "Slamet Riyadi" → "S****t R****i". Tidak ada NIK/alamat. */
const maskName = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => (w.length <= 2 ? w : `${w[0]}${"*".repeat(w.length - 2)}${w[w.length - 1]}`))
    .join(" ");

export async function verifyLetter(hash: string) {
  if (!/^[a-f0-9]{64}$/.test(hash)) return { valid: false };
  const l = await prisma.letterRequest.findUnique({
    where: { verifyHash: hash },
    include: { template: { select: { name: true } }, household: { select: { headName: true } }, rt: { select: { code: true, rw: { select: { name: true } } } } },
  });
  if (!l || l.status !== "SIGNED") return { valid: false };
  return {
    valid: true,
    number: l.number,
    type: l.template.name,
    applicant: maskName(l.household.headName),
    issuer: `${l.rt.rw.name} · ${l.rt.code}`,
    issuedAt: l.finalizedAt,
  };
}
