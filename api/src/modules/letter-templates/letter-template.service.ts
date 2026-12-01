import type { LetterTemplate, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { formatDateId } from "@/lib/format";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import { formatLetterNumber } from "@/modules/settings/letter-number";
import { buildKop, currentRw } from "@/modules/settings/rw-profile.service";
import { inspectDocx, loadDocx, renderDocx } from "./docx";
import { extractHtmlVariables, fillHtml, htmlToDocx, sanitizeTemplateHtml, type Letterhead } from "./html";
import {
  STANDARD_VARIABLES,
  classifyVariables,
  defaultFieldLabel,
  flowWarnings,
  standardVariableList,
} from "./variables";
import type {
  CreateEditorTemplateInput,
  ListTemplatesQuery,
  TemplateField,
  UpdateTemplateInput,
  UploadTemplateInput,
} from "./letter-template.schema";

// Template Surat (Admin RW): unggah .docx atau buat di editor; variabel non-standar menjadi isian warga.

// ───────────── Bentuk response ─────────────

function view(t: LetterTemplate) {
  const { standard, custom } = classifyVariables(t.variables);
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    source: t.source,
    fileName: t.fileName,
    flow: t.flow,
    active: t.active,
    variableCount: t.variables.length,
    variables: t.variables,
    standardVariables: standard,
    fields: t.fields as TemplateField[],
    warnings: flowWarnings(t.flow, t.variables),
    usageCount: t.usageCount,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

const detailView = (t: LetterTemplate) => ({ ...view(t), ...(t.source === "EDITOR" && { htmlBody: t.htmlBody }) });

export { standardVariableList };

// ───────────── Baca ─────────────

export async function listTemplates(query: ListTemplatesQuery) {
  const where: Prisma.LetterTemplateWhereInput = {
    deletedAt: null,
    ...(query.active !== undefined && { active: query.active }),
    ...(query.source && { source: query.source }),
    ...(query.q && { name: { contains: query.q, mode: "insensitive" } }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.letterTemplate.findMany({
      where,
      orderBy: [{ active: "desc" }, { name: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.letterTemplate.count({ where }),
  ]);
  return { data: rows.map(view), meta: { page: query.page, pageSize: query.pageSize, total } };
}

export async function getTemplate(id: string) {
  return detailView(await findOrThrow(prisma, id));
}

/** Template aktif untuk dipilih warga di aplikasi (template nonaktif tidak tampil). */
export async function listActiveTemplatesForWarga() {
  const rows = await prisma.letterTemplate.findMany({
    // EXTERNAL_PDF diajukan lewat endpoint khusus, bukan daftar template isi form.
    where: { deletedAt: null, active: true, source: { not: "EXTERNAL_PDF" } },
    orderBy: { name: "asc" },
    select: { id: true, name: true, description: true, flow: true, fields: true },
  });
  return { data: rows.map((r) => ({ ...r, fields: r.fields as TemplateField[] })) };
}

// ───────────── Buat ─────────────

export async function createFromDocx(input: UploadTemplateInput, file: UploadedFile, actor: Actor) {
  const variables = checkVariables(inspectDocx(file.buffer));
  const fileKey = await putPrivateFile("template", file.buffer);
  const t = await withNewFile(fileKey, () => prisma.$transaction(async (tx) => {
    const rw = await currentRw(tx);
    const created = await tx.letterTemplate.create({
      data: {
        ...input,
        rwId: rw.id,
        source: "DOCX",
        fileKey,
        fileName: displayFileName(file.name),
        variables,
        fields: reconcileFields(variables, []),
        createdById: actor.id,
      },
    });
    await audit(actor, "TEMPLATE_CREATE", "letter_template", created.id, { source: "DOCX", name: created.name }, tx);
    return created;
  }));
  return detailView(t);
}

export async function createFromEditor(input: CreateEditorTemplateInput, actor: Actor) {
  const htmlBody = sanitizeTemplateHtml(input.htmlBody);
  const variables = checkVariables(extractHtmlVariables(htmlBody));
  const t = await prisma.$transaction(async (tx) => {
    const rw = await currentRw(tx);
    const created = await tx.letterTemplate.create({
      data: {
        ...input,
        htmlBody,
        rwId: rw.id,
        source: "EDITOR",
        variables,
        fields: reconcileFields(variables, []),
        createdById: actor.id,
      },
    });
    await audit(actor, "TEMPLATE_CREATE", "letter_template", created.id, { source: "EDITOR", name: created.name }, tx);
    return created;
  });
  return detailView(t);
}

// ───────────── Ubah ─────────────

export async function updateTemplate(id: string, input: UpdateTemplateInput, actor: Actor) {
  const t = await prisma.$transaction(async (tx) => {
    const current = await findOrThrow(tx, id);
    const { htmlBody: rawHtml, fields: fieldInput, ...rest } = input;

    let htmlBody: string | undefined;
    let variables = current.variables;
    if (rawHtml !== undefined) {
      if (current.source !== "EDITOR") {
        throw new ApiError(422, "NOT_EDITOR_TEMPLATE", "Isi template .docx diubah dengan mengunggah file baru.");
      }
      htmlBody = sanitizeTemplateHtml(rawHtml);
      variables = checkVariables(extractHtmlVariables(htmlBody));
    }

    const fields = reconcileFields(variables, (fieldInput ?? current.fields) as TemplateField[], fieldInput !== undefined);
    const updated = await tx.letterTemplate.update({
      where: { id },
      data: { ...rest, ...(htmlBody !== undefined && { htmlBody, variables }), fields },
    });
    await audit(actor, "TEMPLATE_UPDATE", "letter_template", id, { fields: Object.keys(input) }, tx);
    return updated;
  });
  return detailView(t);
}

/** Ganti file .docx; definisi isian untuk variabel yang masih ada dipertahankan. */
export async function replaceTemplateFile(id: string, file: UploadedFile, actor: Actor) {
  const variables = checkVariables(inspectDocx(file.buffer));
  const fileKey = await putPrivateFile("template", file.buffer);
  const { updated, oldKey } = await withNewFile(fileKey, () => prisma.$transaction(async (tx) => {
    const current = await findOrThrow(tx, id);
    if (current.source !== "DOCX") {
      throw new ApiError(422, "NOT_DOCX_TEMPLATE", "Template ini dibuat di editor; ubah isinya lewat editor.");
    }
    const t = await tx.letterTemplate.update({
      where: { id },
      data: { fileKey, fileName: displayFileName(file.name), variables, fields: reconcileFields(variables, current.fields as TemplateField[]) },
    });
    await audit(actor, "TEMPLATE_FILE_REPLACE", "letter_template", id, undefined, tx);
    return { updated: t, oldKey: current.fileKey };
  }));
  // Surat yang sudah terbit menyimpan dokumennya sendiri, jadi file versi lama tidak diperlukan lagi.
  if (oldKey) await deletePrivateFile(oldKey);
  return detailView(updated);
}

/** Salinan dibuat NONAKTIF agar tidak langsung muncul di aplikasi warga. */
export async function duplicateTemplate(id: string, actor: Actor) {
  const src = await findOrThrow(prisma, id);
  const fileKey = src.fileKey ? await putPrivateFile("template", await getPrivateFile(src.fileKey)) : null;
  const t = await withNewFile(fileKey, () => prisma.$transaction(async (tx) => {
    const created = await tx.letterTemplate.create({
      data: {
        rwId: src.rwId,
        name: `Salinan - ${src.name}`.slice(0, 120),
        description: src.description,
        source: src.source,
        fileKey,
        fileName: src.fileName,
        htmlBody: src.htmlBody,
        flow: src.flow,
        active: false,
        variables: src.variables,
        fields: src.fields as Prisma.InputJsonValue,
        createdById: actor.id,
      },
    });
    await audit(actor, "TEMPLATE_DUPLICATE", "letter_template", created.id, { from: id }, tx);
    return created;
  }));
  return detailView(t);
}

/** Hapus (soft). Surat yang pernah dibuat dari template ini tidak ikut terhapus. */
export async function deleteTemplate(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const current = await findOrThrow(tx, id);
    await tx.letterTemplate.update({ where: { id }, data: { deletedAt: new Date(), active: false } });
    await audit(actor, "TEMPLATE_DELETE", "letter_template", id, { name: current.name }, tx);
  });
}

// ───────────── Unduh & pratinjau ─────────────

/** File .docx template: file asli (unggahan) atau hasil konversi dari editor. */
export async function downloadTemplate(id: string) {
  const t = await findOrThrow(prisma, id);
  return { buffer: await templateDocx(t), name: t.name };
}

/** Template diisi data contoh (FR pratinjau). PDF menyusul di modul Surat. */
export async function previewTemplate(id: string) {
  const t = await findOrThrow(prisma, id);
  const data = await sampleData(t);
  const buffer =
    t.source === "DOCX"
      ? renderDocx(await getPrivateFile(t.fileKey!), data)
      : await htmlToDocx(fillHtml(t.htmlBody ?? "", data), await letterhead(), t.name);
  return { buffer, name: `Pratinjau - ${t.name}` };
}

/** File .docx template: file asli (unggahan) atau hasil konversi editor. Dipakai juga modul Surat. */
export async function templateDocx(t: LetterTemplate): Promise<Buffer> {
  if (t.source === "DOCX") {
    if (!t.fileKey) throw errors.notFound("File template tidak ditemukan.");
    const buffer = await getPrivateFile(t.fileKey);
    loadDocx(buffer); // validasi ulang sebelum dikirim
    return buffer;
  }
  return htmlToDocx(t.htmlBody ?? "", await letterhead(), t.name);
}

async function sampleData(t: LetterTemplate): Promise<Record<string, string>> {
  const rw = await currentRw(prisma);
  const data: Record<string, string> = Object.fromEntries(
    Object.entries(STANDARD_VARIABLES).map(([k, v]) => [k, v.sample]),
  );
  Object.assign(data, {
    rw: rw.name.replace(/\D/g, "").padStart(2, "0"),
    kelurahan: rw.kelurahan,
    kecamatan: rw.kecamatan,
    kota: rw.kota,
    nomor_surat: formatLetterNumber(rw.letterNumberFormat, { sequence: 7, date: new Date(), rtCode: "RT 01" }),
    tanggal_surat: formatDateId(new Date()),
    nama_ketua_rw: `Ketua ${rw.name}`,
    jabatan_ttd_rw: `Ketua ${rw.name}`,
  });
  for (const f of t.fields as TemplateField[]) data[f.key] = `(${f.label})`;
  return data;
}

async function letterhead(): Promise<Letterhead> {
  const kop = buildKop(await currentRw(prisma));
  return { title: kop.title, lines: [kop.region, kop.contact] };
}

// ───────────── Helper ─────────────

type Db = Prisma.TransactionClient | typeof prisma;

async function findOrThrow(db: Db, id: string) {
  const t = await db.letterTemplate.findFirst({ where: { id, deletedAt: null } });
  if (!t) throw errors.notFound("Template surat tidak ditemukan.");
  return t;
}

/** Tolak nama penanda yang tidak sah, mis. [Nama Lengkap] → harus [nama_lengkap]. */
function checkVariables(tags: string[]): string[] {
  const { all, invalid } = classifyVariables(tags);
  if (invalid.length) {
    throw new ApiError(
      422,
      "INVALID_VARIABLE",
      `Nama penanda tidak valid: ${invalid.map((t) => `[${t}]`).join(", ")}. Gunakan huruf kecil, angka, dan garis bawah, mis. [nama_lengkap].`,
      { invalid },
    );
  }
  return all;
}

/**
 * Satu definisi isian untuk setiap variabel non-standar.
 * Definisi yang sudah ada dipertahankan; variabel baru mendapat default; variabel yang hilang dibuang.
 * Bila `strict`, kiriman berisi variabel yang tidak ada di template ditolak.
 */
function reconcileFields(variables: string[], existing: TemplateField[], strict = false): TemplateField[] {
  const { custom } = classifyVariables(variables);
  if (strict) {
    const unknown = existing.filter((f) => !custom.includes(f.key)).map((f) => f.key);
    if (unknown.length) {
      throw new ApiError(422, "UNKNOWN_FIELD", `Isian tidak ada di template: ${unknown.join(", ")}.`, { unknown, available: custom });
    }
  }
  return custom.map(
    (key) =>
      existing.find((f) => f.key === key) ?? { key, label: defaultFieldLabel(key), required: true, type: "text", maxLength: 500 },
  );
}

/** Jalankan penyimpanan data; bila gagal, file yang baru ditulis dihapus agar tidak tertinggal. */
async function withNewFile<T>(fileKey: string | null, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (fileKey) await deletePrivateFile(fileKey);
    throw err;
  }
}

const displayFileName = (name: string) => name.replace(/^.*[\\/]/, "").slice(0, 150) || "template.docx";
