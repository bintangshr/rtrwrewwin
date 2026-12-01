import { Prisma, type LetterAction, type LetterStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { decrypt, maskId, randomToken, sha256 } from "@/lib/crypto";
import { detectImageType } from "@/lib/image";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import { assertNotOwnHousehold, isIdentityViewer, requireIdentityViewer, type AuthUser } from "@/lib/rbac";
import type { TemplateField } from "@/modules/letter-templates/letter-template.schema";
import { formatLetterNumber } from "@/modules/settings/letter-number";
import { currentRw } from "@/modules/settings/rw-profile.service";
import { SIGNATURE_SIZE } from "@/modules/settings/letter-settings.service";
import { notifyHousehold } from "@/modules/notifications/notification.service";
import { fireAndForget, notifyLetterWaiting } from "@/modules/notifications/staff-notification.service";
import { convertDocxToPdf } from "./pdf";
import { docSlot, renderInclude, renderLetterDocx, type DocPlacement } from "./letter.render";
import { trimPngToInk } from "@/lib/png-trim";
import { buildExternalPdfDocument } from "./letter-external.service";
import type { DocLayoutInput, ListLettersQuery } from "./letter.schema";

// Permohonan & TTD Surat (pengurus).
// Alur: WAIT_RT → (TTD RT) → WAIT_RW → [Sekretaris RW periksa kelengkapan] → (TTD Ketua RW, atau Sekretaris RW a.n. Ketua) → SIGNED.
//  • Revisi mundur satu langkah: RT → warga (REVISION_CITIZEN), RW → RT (WAIT_RT).
//  • Alur "RW saja" mulai di WAIT_RW (revisi RW → warga); alur "RT saja" final setelah TTD RT.
//  • Setiap perubahan status memeriksa `version` (optimistic lock) dan dicatat di letter_events.

type Tx = Prisma.TransactionClient;
export type Attachment = { key: string; name: string; type: string; size: number };

const listInclude = {
  template: { select: { id: true, name: true, flow: true, source: true } },
  household: { select: { id: true, headName: true, headNikEnc: true } },
  rt: { select: { id: true, code: true } },
  rtSignedBy: { select: { name: true } },
  rwSignedBy: { select: { name: true, position: true } },
  rwCheckedBy: { select: { name: true } },
} satisfies Prisma.LetterRequestInclude;
type LetterListRow = Prisma.LetterRequestGetPayload<{ include: typeof listInclude }>;

export const letterCode = (code: number) => `SRT-${String(code).padStart(6, "0")}`;

// ───────────── Hak akses ─────────────

/** Admin RT hanya surat RT-nya & wajib punya izin "TTD surat"; Admin RW semua surat. */
export function assertCanAccessLetters(user: AuthUser) {
  if (user.role === "RT_ADMIN" && !user.permissions.has("letter.sign_rt")) {
    throw errors.forbidden("Anda tidak memiliki izin untuk menangani surat.");
  }
}

export function scopeWhere(user: AuthUser): Prisma.LetterRequestWhereInput {
  return user.role === "RT_ADMIN" ? { rtId: user.rtId! } : {};
}

/** Status yang menunggu tindakan pengguna ini. */
const actionableStatus = (user: AuthUser): LetterStatus => (user.role === "RT_ADMIN" ? "WAIT_RT" : "WAIT_RW");

function abilities(user: AuthUser, letter: { status: LetterStatus; rtId: string; rwCheckedAt?: Date | null }) {
  const myTurn = letter.status === actionableStatus(user) && (user.role === "RW_ADMIN" || letter.rtId === user.rtId);
  // Tahap RW: pemeriksaan kelengkapan (biasanya Sekretaris RW) tidak menghalangi TTD.
  const canCheck = myTurn && user.role === "RW_ADMIN" && !letter.rwCheckedAt;
  return { canSign: myTurn, canRevise: myTurn, canReject: myTurn, canCheck };
}

// ───────────── Bentuk response ─────────────

function listItem(user: AuthUser, l: LetterListRow) {
  return {
    id: l.id,
    code: letterCode(l.code),
    template: l.template,
    applicant: { householdId: l.household.id, name: l.household.headName, nikMasked: maskId(decrypt(l.household.headNikEnc)) },
    rt: l.rt,
    status: l.status,
    number: l.number,
    rtSigned: l.rtSignedAt ? { by: l.rtSignedBy?.name ?? null, at: l.rtSignedAt } : null,
    rwSigned: l.rwSignedAt ? { by: l.rwSignedBy?.name ?? null, at: l.rwSignedAt, onBehalf: l.rwSignedBy?.position === "SEKRETARIS" } : null,
    rwChecked: l.rwCheckedAt ? { by: l.rwCheckedBy?.name ?? null, at: l.rwCheckedAt } : null,
    needsAction: abilities(user, l).canSign,
    hasDocument: Boolean(l.docKey || l.pdfKey),
    kind: l.template.source === "EXTERNAL_PDF" ? "EXTERNAL_PDF" : "TEMPLATE",
    createdAt: l.createdAt,
    updatedAt: l.updatedAt,
    version: l.version,
  };
}

// ───────────── Baca ─────────────

export async function listLetters(user: AuthUser, query: ListLettersQuery) {
  assertCanAccessLetters(user);
  const and: Prisma.LetterRequestWhereInput[] = [scopeWhere(user)];
  if (user.role === "RW_ADMIN" && query.rtId) and.push({ rtId: query.rtId });
  if (query.mine) and.push({ status: actionableStatus(user) });
  else if (query.status) and.push({ status: query.status });
  if (query.q) {
    const code = Number(query.q.replace(/^SRT-?/i, ""));
    and.push({
      OR: [
        { household: { headName: { contains: query.q, mode: "insensitive" } } },
        { template: { name: { contains: query.q, mode: "insensitive" } } },
        { number: { contains: query.q, mode: "insensitive" } },
        ...(Number.isInteger(code) && code > 0 ? [{ code }] : []),
      ],
    });
  }
  const where: Prisma.LetterRequestWhereInput = { AND: and };

  const [rows, total, waiting] = await prisma.$transaction([
    prisma.letterRequest.findMany({
      where,
      include: listInclude,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.letterRequest.count({ where }),
    prisma.letterRequest.count({ where: { AND: [scopeWhere(user), { status: actionableStatus(user) }] } }),
  ]);
  return { data: rows.map((r) => listItem(user, r)), meta: { page: query.page, pageSize: query.pageSize, total, waitingForMe: waiting } };
}

export async function getLetter(user: AuthUser, id: string) {
  assertCanAccessLetters(user);
  const l = await prisma.letterRequest.findFirst({
    where: { id, ...scopeWhere(user) },
    include: {
      ...listInclude,
      template: { select: { id: true, name: true, flow: true, fields: true, deletedAt: true, source: true } },
      household: { select: { id: true, headName: true, headNikEnc: true, ktpKey: true } },
      events: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true, role: true, position: true } } } },
    },
  });
  if (!l) throw errors.notFound("Surat tidak ditemukan.");

  const hasSignature = Boolean(await prisma.signature.findFirst({ where: { userId: user.id, active: true }, select: { id: true } }));
  const fields = l.template.fields as TemplateField[];
  const values = (l.data ?? {}) as Record<string, string>;
  const attachments = l.attachments as Attachment[];
  const can = abilities(user, l);
  const external = l.template.source === "EXTERNAL_PDF";

  return {
    ...listItem(user, l),
    template: {
      id: l.template.id,
      name: l.template.name,
      flow: l.template.flow,
      source: l.template.source,
      deleted: Boolean(l.template.deletedAt),
    },
    fields: fields.map((f) => ({ key: f.key, label: f.label, type: f.type, value: values[f.key] ?? "" })),
    note: values.note?.trim() || null,
    sourceFileName: external ? values.fileName ?? "dokumen.pdf" : null,
    hasSourcePdf: external && Boolean(l.sourcePdfKey),
    attachments: [
      ...(l.household.ktpKey && isIdentityViewer(user) ? [{ key: "ktp", name: "KTP kepala keluarga", type: "image/jpeg", size: null }] : []),
      ...attachments.map((a) => ({ key: a.key.split("/")[1], name: a.name, type: a.type, size: a.size })),
    ],
    events: l.events.map((e) => ({
      action: e.action,
      note: e.note,
      at: e.createdAt,
      actor: e.actor ? e.actor.name : "Warga (pemohon)",
    })),
    finalizedAt: l.finalizedAt,
    document: { docx: Boolean(l.docKey), pdf: Boolean(l.pdfKey) },
    ...can,
    hasSignature,
  };
}

// ───────────── Tindakan ─────────────

/** Ubah status dengan pemeriksaan versi; gagal bila surat sudah diproses orang lain. */
async function transition(tx: Tx, id: string, version: number, from: LetterStatus, data: Prisma.LetterRequestUncheckedUpdateManyInput) {
  const { count } = await tx.letterRequest.updateMany({ where: { id, version, status: from }, data: { ...data, version: { increment: 1 } } });
  if (count === 0) throw errors.conflict("Surat sudah diproses atau berubah. Muat ulang halaman lalu coba lagi.");
}

async function event(tx: Tx, requestId: string, actorId: string, action: LetterAction, note?: string) {
  await tx.letterEvent.create({ data: { requestId, actorId, action, note } });
}

async function loadForAction(tx: Tx, user: AuthUser, id: string) {
  const l = await tx.letterRequest.findFirst({
    where: { id, ...scopeWhere(user) },
    include: { template: { select: { flow: true, source: true } } },
  });
  if (!l) throw errors.notFound("Surat tidak ditemukan.");
  assertNotOwnHousehold(user, l.householdId);
  if (!abilities(user, l).canSign) {
    throw new ApiError(422, "NOT_YOUR_TURN", "Surat ini tidak sedang menunggu tindakan Anda.");
  }
  return l;
}

/** Nomor urut per RW per tahun (WIB), atomik walau ada TTD bersamaan. */
async function nextNumber(tx: Tx, rwId: string, date: Date) {
  const year = new Date(date.getTime() + 7 * 3600 * 1000).getUTCFullYear();
  const [{ last }] = await tx.$queryRaw<{ last: number }[]>`
    INSERT INTO "letter_counters" ("rw_id", "year", "last") VALUES (${rwId}::uuid, ${year}, 1)
    ON CONFLICT ("rw_id", "year") DO UPDATE SET "last" = "letter_counters"."last" + 1
    RETURNING "last"`;
  return last;
}

export async function signLetter(
  user: AuthUser,
  id: string,
  version: number,
  actor: Actor,
  placement?: { nx: number; ny: number; page?: number; scale?: number; stamp?: { nx: number; ny: number; scale?: number } },
  layout?: DocLayoutInput,
) {
  assertCanAccessLetters(user);
  const signature = await prisma.signature.findFirst({ where: { userId: user.id, active: true }, orderBy: { createdAt: "desc" } });
  if (!signature) {
    throw new ApiError(422, "SIGNATURE_REQUIRED", "Simpan tanda tangan Anda dulu di Setting → Tanda tangan.");
  }

  const finalized = await prisma.$transaction(
    async (tx) => {
      const l = await loadForAction(tx, user, id);
      const now = new Date();
      const isRt = user.role === "RT_ADMIN";
      const final = !isRt || l.template.flow === "RT_ONLY";
      const external = l.template.source === "EXTERNAL_PDF";
      if (external && !placement) {
        throw new ApiError(
          422,
          "PLACEMENT_REQUIRED",
          "Geser tanda tangan ke posisi yang tepat pada PDF sebelum menandatangani.",
        );
      }
      const signer = isRt
        ? { rtSignatureId: signature.id, rtSignedById: user.id, rtSignedAt: now }
        : { rwSignatureId: signature.id, rwSignedById: user.id, rwSignedAt: now };

      let signPlacementUpdate: Prisma.LetterRequestUncheckedUpdateManyInput = {};
      if (external && placement) {
        const prev = (l.signPlacement ?? {}) as Record<string, unknown>;
        const slot = {
          nx: placement.nx,
          ny: placement.ny,
          ...(placement.page != null ? { page: placement.page } : {}),
          ...(placement.scale != null ? { scale: placement.scale } : {}),
        };
        const stamp = !isRt && placement.stamp ? { stamp: placement.stamp } : {};
        signPlacementUpdate = {
          signPlacement: isRt ? { ...prev, rt: slot } : { ...prev, rw: slot, ...stamp },
        };
      } else if (!external && layout) {
        // Surat template: geser per surat menggantikan setelan bawaan (Setting → Tanda tangan) untuk TTD ini.
        const prev = (l.signPlacement ?? {}) as Record<string, unknown>;
        const stamp = !isRt && layout.stamp ? { stamp: layout.stamp } : {};
        signPlacementUpdate = {
          signPlacement: isRt ? { ...prev, rt: layout.signature } : { ...prev, rw: layout.signature, ...stamp },
        };
      }

      let finalData: Prisma.LetterRequestUncheckedUpdateManyInput = {};
      if (final) {
        const rw = await currentRw(tx);
        const number = formatLetterNumber(rw.letterNumberFormat, {
          sequence: await nextNumber(tx, rw.id, now),
          date: now,
          rtCode: (await tx.rt.findUniqueOrThrow({ where: { id: l.rtId }, select: { code: true } })).code,
        });
        // Kode verifikasi acak (tidak bisa ditebak) untuk QR di dokumen.
        finalData = { status: "SIGNED", number, finalizedAt: now, verifyHash: sha256(`${id}|${number}|${randomToken(24)}`) };
      }

      await transition(tx, id, version, l.status, {
        ...signer,
        ...signPlacementUpdate,
        ...(final ? finalData : { status: "WAIT_RW" }),
      });
      await event(tx, id, user.id, isRt ? "SIGN_RT" : "SIGN_RW");
      await audit(actor, isRt ? "LETTER_SIGN_RT" : "LETTER_SIGN_RW", "letter_request", id, final ? { number: finalData.number as string } : undefined, tx);
      return final;
    },
    { isolationLevel: "Serializable" },
  );

  if (finalized) await buildFinalDocument(id);
  else fireAndForget(() => notifyLetterWaiting(id)); // TTD RT selesai → giliran RW
  const result = await getLetter(user, id);
  if (finalized) {
    await notifyHousehold(result.applicant.householdId, {
      type: "LETTER",
      title: "Surat selesai",
      body: `${result.template.name} sudah ditandatangani (No. ${result.number}). Unduh suratnya di aplikasi.`,
      refId: id,
    });
  }
  return result;
}

export async function reviseLetter(user: AuthUser, id: string, version: number, note: string, actor: Actor) {
  assertCanAccessLetters(user);
  await prisma.$transaction(async (tx) => {
    const l = await loadForAction(tx, user, id);
    // RT → warga. RW → RT (atau → warga bila alur "RW saja"); TTD RT sebelumnya dibatalkan.
    const toCitizen = user.role === "RT_ADMIN" || l.template.flow === "RW_ONLY";
    const prevPlacement = (l.signPlacement ?? {}) as Record<string, unknown>;
    const { rt: _rtPlaced, ...placementWithoutRt } = prevPlacement;
    const clearedPlacement: Prisma.InputJsonValue | typeof Prisma.DbNull =
      Object.keys(placementWithoutRt).length > 0
        ? (placementWithoutRt as Prisma.InputJsonValue)
        : Prisma.DbNull;
    await transition(
      tx,
      id,
      version,
      l.status,
      toCitizen
        ? { status: "REVISION_CITIZEN", rwCheckedAt: null, rwCheckedById: null, signPlacement: Prisma.DbNull }
        : {
            status: "WAIT_RT",
            rtSignatureId: null,
            rtSignedById: null,
            rtSignedAt: null,
            rwCheckedAt: null,
            rwCheckedById: null,
            signPlacement: clearedPlacement,
          },
    );
    await event(tx, id, user.id, "REVISE", note);
    await audit(actor, "LETTER_REVISE", "letter_request", id, { to: toCitizen ? "REVISION_CITIZEN" : "WAIT_RT" }, tx);
  });
  const result = await getLetter(user, id);
  if (result.status === "REVISION_CITIZEN") {
    await notifyHousehold(result.applicant.householdId, { type: "LETTER", title: "Surat perlu diperbaiki", body: `${result.template.name}: ${note}`, refId: id });
  } else fireAndForget(() => notifyLetterWaiting(id)); // RW mengembalikan ke RT
  return result;
}

/** Tahap RW: tandai kelengkapan surat sudah diperiksa (Sekretaris RW) sebelum ditandatangani. */
export async function checkLetter(user: AuthUser, id: string, version: number, actor: Actor) {
  assertCanAccessLetters(user);
  await prisma.$transaction(async (tx) => {
    const l = await loadForAction(tx, user, id);
    if (!abilities(user, l).canCheck) throw new ApiError(422, "CANNOT_CHECK", "Surat ini tidak sedang menunggu pemeriksaan RW atau sudah diperiksa.");
    await transition(tx, id, version, l.status, { rwCheckedAt: new Date(), rwCheckedById: user.id });
    await event(tx, id, user.id, "CHECK_RW");
    await audit(actor, "LETTER_CHECK_RW", "letter_request", id, undefined, tx);
  });
  return getLetter(user, id);
}

export async function rejectLetter(user: AuthUser, id: string, version: number, note: string, actor: Actor) {
  assertCanAccessLetters(user);
  await prisma.$transaction(async (tx) => {
    const l = await loadForAction(tx, user, id);
    await transition(tx, id, version, l.status, { status: "REJECTED" });
    await event(tx, id, user.id, "REJECT", note);
    await audit(actor, "LETTER_REJECT", "letter_request", id, undefined, tx);
  });
  const result = await getLetter(user, id);
  await notifyHousehold(result.applicant.householdId, { type: "LETTER", title: "Surat ditolak", body: `${result.template.name}: ${note}`, refId: id });
  return result;
}

/** TTD massal (Admin RW): setiap surat diproses terpisah; hasil per surat dilaporkan. */
export async function bulkSign(user: AuthUser, ids: string[], actor: Actor) {
  if (user.role !== "RW_ADMIN") throw errors.forbidden("TTD massal hanya untuk Admin RW.");
  const results: { id: string; ok: boolean; number?: string | null; message?: string }[] = [];
  for (const id of [...new Set(ids)]) {
    try {
      const l = await prisma.letterRequest.findUnique({ where: { id }, select: { version: true } });
      if (!l) throw errors.notFound("Surat tidak ditemukan.");
      const signed = await signLetter(user, id, l.version, actor);
      results.push({ id, ok: true, number: signed.number });
    } catch (e) {
      results.push({ id, ok: false, message: e instanceof ApiError ? e.message : "Gagal menandatangani." });
    }
  }
  return { results, signed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length };
}

// ───────────── Dokumen ─────────────

/**
 * Buat dokumen final (.docx + .pdf bila LibreOffice tersedia).
 * Bila gagal, surat tetap SIGNED dan dokumen bisa dibuat ulang lewat `regenerateDocument`.
 */
export async function buildFinalDocument(id: string, opts: { throwOnError?: boolean } = {}) {
  const letter = await prisma.letterRequest.findUniqueOrThrow({ where: { id }, include: renderInclude });
  try {
    if (letter.template.source === "EXTERNAL_PDF") {
      const pdf = await buildExternalPdfDocument(letter, "final");
      const pdfKey = await putPrivateFile("letter", pdf);
      await prisma.letterRequest.update({ where: { id }, data: { pdfKey, docKey: null } });
      for (const old of [letter.docKey, letter.pdfKey]) if (old) await deletePrivateFile(old);
      return;
    }
    const docx = await renderLetterDocx(letter, "final");
    const pdf = await convertDocxToPdf(docx);
    const docKey = await putPrivateFile("letter", docx);
    const pdfKey = pdf ? await putPrivateFile("letter", pdf) : null;
    await prisma.letterRequest.update({ where: { id }, data: { docKey, pdfKey } });
    for (const old of [letter.docKey, letter.pdfKey]) if (old) await deletePrivateFile(old);
  } catch (e) {
    console.error(`Gagal membuat dokumen surat ${id}:`, e);
    if (opts.throwOnError) throw e;
  }
}

export async function regenerateDocument(user: AuthUser, id: string, actor: Actor) {
  assertCanAccessLetters(user);
  const l = await prisma.letterRequest.findFirst({
    where: { id, ...scopeWhere(user) },
    select: { status: true },
  });
  if (!l) throw errors.notFound("Surat tidak ditemukan.");
  if (l.status !== "SIGNED") throw new ApiError(422, "NOT_SIGNED", "Dokumen final hanya untuk surat yang sudah ditandatangani.");
  await buildFinalDocument(id, { throwOnError: true });
  await audit(actor, "LETTER_DOCUMENT_REGENERATE", "letter_request", id);
  return getLetter(user, id);
}

export type FileOut = { buffer: Buffer; type: string; name: string };

/** Pratinjau surat dengan data pemohon (PDF bila tersedia, .docx bila belum). */
export async function previewLetter(user: AuthUser, id: string): Promise<FileOut> {
  assertCanAccessLetters(user);
  const letter = await prisma.letterRequest.findFirst({ where: { id, ...scopeWhere(user) }, include: renderInclude });
  if (!letter) throw errors.notFound("Surat tidak ditemukan.");
  if (letter.template.source === "EXTERNAL_PDF") {
    const mode = letter.status === "SIGNED" ? "final" : "preview";
    const buffer = await buildExternalPdfDocument(letter, mode);
    return { buffer, type: "application/pdf", name: `Pratinjau ${letterCode(letter.code)}` };
  }
  return toFile(await renderLetterDocx(letter, letter.status === "SIGNED" ? "final" : "preview"), `Pratinjau ${letterCode(letter.code)}`);
}

export async function finalDocument(where: Prisma.LetterRequestWhereInput): Promise<FileOut> {
  const l = await prisma.letterRequest.findFirst({
    where: { ...where, status: "SIGNED" },
    include: { template: { select: { name: true } } },
  });
  if (!l) throw errors.notFound("Surat belum ditandatangani.");
  const name = `${l.template.name} - ${l.number ?? letterCode(l.code)}`;
  // Bangun ulang saat unduh agar trim/baseline TTD terbaru ikut (surat lama tidak perlu regenerate manual).
  try {
    await buildFinalDocument(l.id, { throwOnError: true });
  } catch (e) {
    console.error(`Gagal membangun ulang dokumen surat ${l.id}:`, e);
    if (l.pdfKey) return { buffer: await getPrivateFile(l.pdfKey), type: "application/pdf", name };
    if (l.docKey) return { buffer: await getPrivateFile(l.docKey), type: DOCX, name };
    throw new ApiError(409, "DOCUMENT_PENDING", "Dokumen surat belum tersedia. Hubungi pengurus RW.");
  }
  const fresh = await prisma.letterRequest.findFirst({
    where: { id: l.id },
    select: { pdfKey: true, docKey: true },
  });
  if (fresh?.pdfKey) return { buffer: await getPrivateFile(fresh.pdfKey), type: "application/pdf", name };
  if (fresh?.docKey) return { buffer: await getPrivateFile(fresh.docKey), type: DOCX, name };
  throw new ApiError(409, "DOCUMENT_PENDING", "Dokumen surat belum tersedia. Hubungi pengurus RW.");
}

export const staffFinalDocument = (user: AuthUser, id: string) => {
  assertCanAccessLetters(user);
  return finalDocument({ id, ...scopeWhere(user) });
};

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

async function toFile(docx: Buffer, name: string): Promise<FileOut> {
  const pdf = await convertDocxToPdf(docx);
  return pdf ? { buffer: pdf, type: "application/pdf", name } : { buffer: docx, type: DOCX, name };
}

/** Lampiran: "ktp" = foto KTP dari data warga (diaudit); selain itu harus termasuk lampiran surat ini. */
export async function readLetterAttachment(user: AuthUser, id: string, key: string, actor: Actor): Promise<FileOut> {
  assertCanAccessLetters(user);
  const l = await prisma.letterRequest.findFirst({ where: { id, ...scopeWhere(user) }, include: { household: { select: { ktpKey: true } } } });
  if (!l) throw errors.notFound("Surat tidak ditemukan.");
  if (key === "ktp") {
    requireIdentityViewer(user);
    if (!l.household.ktpKey) throw errors.notFound("Foto KTP tidak tersedia.");
    await audit(actor, "HOUSEHOLD_KTP_VIEW", "household", l.householdId, { via: "letter", letterId: id });
    const buffer = await getPrivateFile(l.household.ktpKey);
    return { buffer, type: detectImageType(buffer) ?? "image/jpeg", name: "KTP" };
  }
  const att = (l.attachments as Attachment[]).find((a) => a.key === `attachment/${key}`);
  if (!att) throw errors.notFound("Lampiran tidak ditemukan.");
  return { buffer: await getPrivateFile(att.key), type: att.type, name: att.name };
}

/**
 * Ukuran asli TTD & cap (cm) untuk dialog geser, agar kotak di pratinjau sama besar dengan hasil di PDF.
 * `hasStamp` hanya true untuk pengurus RW (cap dipakai saat TTD RW).
 */
export async function signLayout(user: AuthUser, id: string) {
  assertCanAccessLetters(user);
  const l = await prisma.letterRequest.findFirst({
    where: { id, ...scopeWhere(user) },
    select: { id: true, rtSignatureId: true, signPlacement: true, template: { select: { source: true } } },
  });
  if (!l) throw errors.notFound("Surat tidak ditemukan.");
  const rw = await currentRw();
  const signatureHeightCm = rw.signatureHeightCm ?? SIGNATURE_SIZE.signatureHeightCm.default;
  // Surat template: posisi TTD RT yang sudah dibubuhkan, untuk ditampilkan (tetap) di pratinjau tahap RW.
  const rtSlot = docSlot((l.signPlacement as DocPlacement | null)?.rt);
  const rtSigned =
    l.rtSignatureId && l.template.source !== "EXTERNAL_PDF"
      ? (rtSlot ?? { dxCm: rw.signatureOffsetXCm, dyCm: rw.signatureOffsetYCm, scale: 1 })
      : null;
  return {
    signatureHeightCm,
    signatureWidthCm: Math.round(signatureHeightCm * SIGNATURE_SIZE.signatureWidthRatio * 10) / 10,
    stampSizeCm: rw.stampSizeCm ?? SIGNATURE_SIZE.stampSizeCm.default,
    hasStamp: user.role === "RW_ADMIN" && Boolean(rw.stampKey),
    /** Setelan bawaan geser dari penanda (surat template) — titik awal di dialog geser. */
    signatureOffsetXCm: rw.signatureOffsetXCm,
    signatureOffsetYCm: rw.signatureOffsetYCm,
    stampOffsetXCm: rw.stampOffsetXCm,
    stampOffsetYCm: rw.stampOffsetYCm,
    rtSigned,
  };
}

/** Gambar TTD RT yang sudah dibubuhkan (dipotong ke tinta), untuk pratinjau geser tahap RW. */
export async function signedRtImage(user: AuthUser, id: string): Promise<Buffer> {
  assertCanAccessLetters(user);
  const l = await prisma.letterRequest.findFirst({ where: { id, ...scopeWhere(user) }, select: { rtSignature: { select: { imageKey: true } } } });
  if (!l?.rtSignature) throw errors.notFound("TTD RT belum ada.");
  return trimPngToInk(await getPrivateFile(l.rtSignature.imageKey));
}

/**
 * Surat template untuk dialog geser (.docx): TTD yang sudah ada tampil, posisi TTD yang akan dibubuhkan
 * (dan cap saat tahap RW) ditandai teks [[TTD_RT]] / [[TTD_RW]] / [[CAP_RW]].
 */
export async function signPreview(user: AuthUser, id: string): Promise<FileOut> {
  assertCanAccessLetters(user);
  const letter = await prisma.letterRequest.findFirst({ where: { id, ...scopeWhere(user) }, include: renderInclude });
  if (!letter) throw errors.notFound("Surat tidak ditemukan.");
  if (letter.template.source === "EXTERNAL_PDF") throw new ApiError(422, "NOT_TEMPLATE_LETTER", "Surat PDF memakai pratinjau PDF.");
  // Selalu .docx (bukan PDF): posisi penanda dicari di dokumen yang ditampilkan browser.
  return { buffer: await renderLetterDocx(letter, "placement"), type: DOCX, name: `Pratinjau ${letterCode(letter.code)}` };
}

/** Gambar cap RW untuk dialog geser — pengurus RW yang bisa menandatangani surat ini (termasuk Sekretaris a.n. Ketua). */
export async function signStamp(user: AuthUser, id: string): Promise<Buffer> {
  if (user.role !== "RW_ADMIN") throw errors.forbidden("Cap RW hanya dipakai saat TTD RW.");
  const layout = await signLayout(user, id);
  if (!layout.hasStamp) throw errors.notFound("Cap RW belum diunggah.");
  return getPrivateFile((await currentRw()).stampKey!);
}
