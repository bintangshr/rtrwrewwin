import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { encrypt, maskId, nikHash } from "@/lib/crypto";
import type { AuthUser } from "@/lib/rbac";
import { importRowSchema, type ImportRow } from "./household.schema";

// Import data KK dari Excel/CSV (Admin RW: semua RT, kolom RT wajib; pengurus RT: RT sendiri).
// NIK yang sudah ada dilewati (bukan error) agar file yang sama bisa diunggah ulang setelah ditambah baris baru.
// Bila ada satu baris tidak valid, tidak ada yang disimpan — perbaiki file lalu unggah ulang.

export const MAX_IMPORT_ROWS = 2000;

const COLUMNS = [
  { key: "rt", header: "RT", aliases: ["rt", "kode rt"], width: 8 },
  { key: "nik", header: "NIK Kepala Keluarga", aliases: ["nik", "nik kepala keluarga", "nik kk"], width: 22 },
  { key: "headName", header: "Nama Kepala Keluarga", aliases: ["nama", "nama kepala keluarga", "kepala keluarga"], width: 30 },
  { key: "kkNumber", header: "No. KK", aliases: ["no. kk", "no kk", "nomor kk", "kk", "no. kartu keluarga"], width: 22 },
  { key: "houseNo", header: "No. Rumah", aliases: ["no. rumah", "no rumah", "nomor rumah", "rumah"], width: 12 },
  { key: "street", header: "Jalan / Gang", aliases: ["jalan", "jalan / gang", "alamat", "gang"], width: 28 },
] as const;
type ColumnKey = (typeof COLUMNS)[number]["key"];

/** Template kosong dengan kolom NIK/No. KK berformat Teks (angka 16 digit tidak terpotong Excel). */
export async function importTemplate(user: AuthUser) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Data KK");
  const cols = user.role === "RT_ADMIN" ? COLUMNS.filter((c) => c.key !== "rt") : COLUMNS;
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.width, style: { numFmt: "@" } }));
  ws.getRow(1).font = { bold: true };
  ws.addRow({ rt: "01", nik: "3201010101010001", headName: "Contoh Nama Warga", kkNumber: "3201010101010002", houseNo: "A-1", street: "Jl. Contoh" });
  ws.getRow(2).font = { italic: true, color: { argb: "FF888888" } };
  const info = wb.addWorksheet("Petunjuk");
  info.getColumn(1).width = 100;
  for (const line of [
    "Isi satu baris per Kartu Keluarga (kepala keluarga). Hapus baris contoh sebelum mengunggah.",
    "Wajib: NIK Kepala Keluarga (16 digit) dan Nama Kepala Keluarga." + (user.role === "RT_ADMIN" ? "" : " Kolom RT wajib (mis. 01 atau RT 01)."),
    "Opsional: No. KK (16 digit), No. Rumah, Jalan / Gang.",
    "Ketik NIK & No. KK sebagai teks (kolom sudah berformat Teks) agar digit terakhir tidak berubah.",
    "NIK yang sudah terdaftar akan dilewati. Saat warga mendaftar di aplikasi dengan NIK yang sama, akunnya terhubung ke data ini.",
  ])
    info.addRow([line]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

type RowError = { row: number; message: string };
type ParsedRow = ImportRow & { row: number };

const text = (v: ExcelJS.CellValue): string | number | undefined => {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "number") return v;
  if (typeof v === "string") return v;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object" && "richText" in v) return v.richText.map((r) => r.text).join("");
  if (typeof v === "object" && "text" in v) return String(v.text);
  if (typeof v === "object" && "result" in v) return v.result === undefined || v.result === null ? undefined : String(v.result);
  return String(v);
};

/**
 * CSV → baris teks. Semua sel dibaca sebagai teks (NIK tidak berubah jadi angka). Pemisah koma atau titik koma
 * (ekspor Excel berbahasa Indonesia memakai titik koma); tanda kutip ganda didukung.
 */
function parseCsv(content: string): string[][] {
  const text = content.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) row.push(cell), (cell = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell), rows.push(row), (row = []), (cell = "");
    } else cell += ch;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  return rows;
}

async function readSheet(buffer: Buffer, fileName: string): Promise<ExcelJS.Worksheet> {
  const wb = new ExcelJS.Workbook();
  try {
    if (/\.csv$/i.test(fileName)) {
      const ws = wb.addWorksheet("CSV");
      for (const r of parseCsv(buffer.toString("utf8"))) ws.addRow(r);
      return ws;
    }
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw new ApiError(422, "INVALID_FILE", "File tidak bisa dibaca. Gunakan template .xlsx (atau .csv) dari tombol Unduh template.");
  }
  const ws = wb.worksheets[0];
  if (!ws) throw new ApiError(422, "INVALID_FILE", "File tidak berisi lembar kerja.");
  return ws;
}

function parseRows(ws: ExcelJS.Worksheet) {
  const header = ws.getRow(1);
  const colOf = new Map<ColumnKey, number>();
  header.eachCell((cell, col) => {
    const name = String(text(cell.value) ?? "").trim().toLowerCase();
    const def = COLUMNS.find((c) => c.aliases.includes(name as never));
    if (def && !colOf.has(def.key)) colOf.set(def.key, col);
  });
  if (!colOf.has("nik") || !colOf.has("headName")) {
    throw new ApiError(422, "INVALID_FILE", "Kolom 'NIK Kepala Keluarga' dan 'Nama Kepala Keluarga' tidak ditemukan di baris pertama. Gunakan template.");
  }

  const rows: ParsedRow[] = [];
  const errors: RowError[] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const raw: Partial<Record<ColumnKey, string | number>> = {};
    for (const [key, col] of colOf) raw[key] = text(ws.getRow(r).getCell(col).value);
    const values = Object.values(raw).filter((v) => v !== undefined && String(v).trim() !== "");
    if (!values.length) continue; // baris kosong
    if (rows.length + errors.length >= MAX_IMPORT_ROWS) {
      throw new ApiError(422, "TOO_MANY_ROWS", `Maksimal ${MAX_IMPORT_ROWS} baris per file. Bagi menjadi beberapa file.`);
    }
    // Angka 16 digit di sel berformat Angka sudah dibulatkan Excel — tolak daripada menyimpan NIK yang salah.
    const numeric = (["nik", "kkNumber"] as const).find((k) => typeof raw[k] === "number" && String(raw[k]).replace(/\D/g, "").length > 15);
    if (numeric) {
      errors.push({ row: r, message: `${numeric === "nik" ? "NIK" : "No. KK"} tersimpan sebagai angka sehingga digit terakhir bisa berubah. Ubah format sel menjadi Teks lalu ketik ulang.` });
      continue;
    }
    const blankToUndef = (v: string | number | undefined) => (v === undefined || String(v).trim() === "" ? undefined : String(v));
    const parsed = importRowSchema.safeParse({
      rt: blankToUndef(raw.rt),
      nik: String(raw.nik ?? ""),
      headName: String(raw.headName ?? ""),
      kkNumber: blankToUndef(raw.kkNumber),
      houseNo: blankToUndef(raw.houseNo),
      street: blankToUndef(raw.street),
    });
    if (!parsed.success) {
      errors.push({ row: r, message: parsed.error.issues.map((i) => i.message).join("; ") });
      continue;
    }
    rows.push({ ...parsed.data, row: r });
  }
  return { rows, errors };
}

/** "01", "1", "RT 01", "rt1" → digit tanpa nol depan untuk dicocokkan dengan kode RT. */
const rtDigits = (v: string) => String(Number(v.replace(/\D/g, "") || "NaN"));

/**
 * Baca & periksa file. `commit` = false hanya mengembalikan pratinjau; `commit` = true menyimpan baris baru
 * (ditolak bila masih ada baris bermasalah).
 */
export async function importHouseholds(user: AuthUser, file: { buffer: Buffer; name: string }, opts: { commit: boolean }, actor: Actor) {
  const ws = await readSheet(file.buffer, file.name);
  const { rows, errors } = parseRows(ws);
  const totalRows = rows.length + errors.length;

  const rts = await prisma.rt.findMany({ where: { deletedAt: null }, select: { id: true, code: true } });
  const rtByDigits = new Map(rts.map((rt) => [rtDigits(rt.code), rt]));
  const ownRt = user.role === "RT_ADMIN" ? rts.find((rt) => rt.id === user.rtId) : undefined;

  const seen = new Map<string, number>();
  const ready: (ParsedRow & { rtId: string; rtCode: string; hash: string })[] = [];
  for (const row of rows) {
    let rt = ownRt;
    if (user.role === "RT_ADMIN") {
      if (row.rt && rtDigits(row.rt) !== rtDigits(ownRt!.code)) {
        errors.push({ row: row.row, message: `Baris untuk ${row.rt}; Anda hanya dapat mengimpor data ${ownRt!.code}.` });
        continue;
      }
    } else {
      rt = row.rt ? rtByDigits.get(rtDigits(row.rt)) : undefined;
      if (!rt) {
        errors.push({ row: row.row, message: row.rt ? `RT "${row.rt}" tidak ditemukan.` : "Kolom RT wajib diisi." });
        continue;
      }
    }
    const hash = nikHash(row.nik);
    const dup = seen.get(hash);
    if (dup) {
      errors.push({ row: row.row, message: `NIK sama dengan baris ${dup}.` });
      continue;
    }
    seen.set(hash, row.row);
    ready.push({ ...row, rtId: rt!.id, rtCode: rt!.code, hash });
  }

  const existing = new Set(
    (await prisma.household.findMany({ where: { nikHash: { in: ready.map((r) => r.hash) } }, select: { nikHash: true } })).map((h) => h.nikHash),
  );
  const toCreate = ready.filter((r) => !existing.has(r.hash));
  const skipped = ready.filter((r) => existing.has(r.hash)).map((r) => ({ row: r.row, nikMasked: maskId(r.nik), headName: r.headName, message: "NIK sudah terdaftar — dilewati." }));
  errors.sort((a, b) => a.row - b.row);

  const preview = {
    total: totalRows,
    toCreate: toCreate.length,
    skipped,
    errors,
    sample: toCreate.slice(0, 10).map((r) => ({ row: r.row, rt: r.rtCode, nikMasked: maskId(r.nik), headName: r.headName, houseNo: r.houseNo ?? null })),
  };
  if (!opts.commit) return { ...preview, imported: 0 };
  if (errors.length) {
    throw new ApiError(422, "IMPORT_INVALID", `${errors.length} baris bermasalah. Perbaiki file lalu unggah ulang — belum ada data yang disimpan.`, errors);
  }
  if (!toCreate.length) return { ...preview, imported: 0 };

  const imported = await prisma.$transaction(async (tx) => {
    const { count } = await tx.household.createMany({
      data: toCreate.map((r) => ({
        rtId: r.rtId,
        headName: r.headName,
        headNikEnc: encrypt(r.nik),
        nikHash: r.hash,
        kkNumberEnc: r.kkNumber ? encrypt(r.kkNumber) : null,
        houseNo: r.houseNo ?? null,
        street: r.street ?? null,
        createdById: user.id,
      })),
      skipDuplicates: true, // NIK yang ditambahkan bersamaan oleh pengurus lain
    });
    await audit(actor, "HOUSEHOLD_IMPORT", "household", null, { file: file.name, created: count, skipped: skipped.length }, tx);
    return count;
  });
  return { ...preview, imported };
}
