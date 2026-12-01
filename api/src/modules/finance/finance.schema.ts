import { z } from "zod";
import { dateSchema, paginationSchema } from "@/lib/validation";
import { PERIOD_RE } from "./period";

export const periodSchema = z.string().trim().regex(PERIOD_RE, "Format bulan YYYY-MM.");
const money = (label: string, min = 0) =>
  z.coerce
    .number(`${label} harus berupa angka.`)
    .int(`${label} harus bilangan bulat (rupiah).`)
    .min(min, `${label} minimal Rp ${min.toLocaleString("id-ID")}.`)
    .max(1_000_000_000, `${label} terlalu besar.`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .optional()
    .transform((v) => v || null);

const dueDaySchema = z.coerce.number().int().min(1, "Jatuh tempo tanggal 1–28.").max(28, "Jatuh tempo tanggal 1–28.");

// ───────────── Pengaturan kas RW ─────────────

/** Field rekening yang tidak dikirim tidak diubah; string kosong = dikosongkan. */
const optionalClearable = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter.`)
    .transform((v) => v || null)
    .optional();

export const updateSettingSchema = z
  .object({
    billingStart: periodSchema.optional(),
    openingBalance: money("Saldo awal").optional(),
    bankName: optionalClearable(60),
    accountNumber: z
      .string()
      .trim()
      .regex(/^[0-9 -]{0,30}$/, "No. rekening hanya angka.")
      .transform((v) => v || null)
      .optional(),
    accountName: optionalClearable(100),
    paymentNote: optionalClearable(500),
  })
  .strict();

// ───────────── Iuran setoran RT ─────────────

/** Nominal tetap per RT. RT yang tidak dicantumkan (atau Rp 0) tidak ditagih. */
const amountsSchema = z
  .array(z.object({ rtId: z.uuid("RT tidak valid."), amount: money("Nominal") }).strict())
  .min(1, "Isi nominal minimal untuk satu RT.")
  .max(50)
  .refine((list) => new Set(list.map((a) => a.rtId)).size === list.length, "Satu RT hanya boleh punya satu nominal.")
  .refine((list) => list.some((a) => a.amount > 0), "Isi nominal lebih dari Rp 0 minimal untuk satu RT.");

/** Nominal item khusus RT tertentu (Rp 0 = item tidak ditagih di RT itu). */
const rtAmountsSchema = z
  .array(z.object({ rtId: z.uuid("RT tidak valid."), amount: money("Nominal item") }).strict())
  .max(50)
  .refine((list) => new Set(list.map((a) => a.rtId)).size === list.length, "Satu RT hanya boleh punya satu nominal per item.");

/**
 * Rincian item per KK (mis. Keamanan, Kebersihan, Operasional). Tagihan RT = jumlah item × jumlah KK aktif RT.
 * amount = nominal bawaan semua RT; rtAmounts (opsional) = nominal khusus RT tertentu.
 */
const componentsSchema = z
  .array(
    z
      .object({
        label: z.string().trim().min(2, "Nama item minimal 2 karakter.").max(40),
        amount: money("Nominal item"),
        rtAmounts: rtAmountsSchema.optional(),
      })
      .strict(),
  )
  .min(1, "Isi minimal satu item per KK.")
  .max(10, "Maksimal 10 item.")
  .refine((list) => new Set(list.map((c) => c.label.toLowerCase())).size === list.length, "Nama item tidak boleh sama.")
  .refine((list) => list.some((c) => c.amount > 0 || c.rtAmounts?.some((a) => a.amount > 0)), "Nominal per KK harus lebih dari Rp 0.");

const scheduleSchema = z.enum(["MONTHLY", "YEARLY", "ONCE"], "Jadwal harus MONTHLY, YEARLY, atau ONCE.");
const basisSchema = z.enum(["PER_RT", "PER_HOUSEHOLD"], "Dasar hitung harus PER_RT atau PER_HOUSEHOLD.");

/** Nominal sesuai dasar hitung: PER_RT → amounts (per RT); PER_HOUSEHOLD → components (item per KK). */
function requireAmountsFor(basis: "PER_RT" | "PER_HOUSEHOLD", v: { amounts?: unknown; components?: unknown }, ctx: z.RefinementCtx) {
  if (basis === "PER_RT" && !v.amounts) ctx.addIssue({ code: "custom", path: ["amounts"], message: "Isi nominal per RT." });
  if (basis === "PER_HOUSEHOLD" && !v.components) ctx.addIssue({ code: "custom", path: ["components"], message: "Isi rincian item per KK." });
  if (basis === "PER_RT" && v.components) ctx.addIssue({ code: "custom", path: ["components"], message: "Rincian item hanya untuk iuran per KK." });
  if (basis === "PER_HOUSEHOLD" && v.amounts) ctx.addIssue({ code: "custom", path: ["amounts"], message: "Nominal per RT hanya untuk iuran per RT." });
}

/**
 * Buat iuran setoran beserta nominal awal (berlaku mulai startPeriod).
 * basis PER_RT: amounts [{ rtId, amount }]; PER_HOUSEHOLD: components [{ label, amount }] per KK.
 * MONTHLY: dueDay; YEARLY: dueMonth + dueDay; ONCE: dueDate (batas bayar, opsional).
 */
export const createDueSchema = z
  .object({
    name: z.string().trim().min(3, "Nama iuran minimal 3 karakter.").max(60),
    description: optionalText(300),
    schedule: scheduleSchema,
    startPeriod: periodSchema,
    endPeriod: periodSchema.nullable().optional(),
    dueDay: dueDaySchema.nullable().optional(),
    dueMonth: z.coerce.number().int().min(1).max(12).nullable().optional(),
    dueDate: dateSchema.nullable().optional(),
    basis: basisSchema.default("PER_RT"),
    amounts: amountsSchema.optional(),
    components: componentsSchema.optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    requireAmountsFor(v.basis, v, ctx);
    if (v.schedule === "YEARLY" && !v.dueMonth) ctx.addIssue({ code: "custom", path: ["dueMonth"], message: "Bulan jatuh tempo wajib diisi untuk iuran tahunan." });
    if (v.schedule !== "ONCE" && !v.dueDay) ctx.addIssue({ code: "custom", path: ["dueDay"], message: "Tanggal jatuh tempo wajib diisi." });
    if (v.schedule !== "ONCE" && v.dueDate) ctx.addIssue({ code: "custom", path: ["dueDate"], message: "Batas bayar hanya untuk iuran sekali bayar." });
    if (v.schedule === "ONCE" && v.endPeriod) ctx.addIssue({ code: "custom", path: ["endPeriod"], message: "Iuran sekali bayar tidak punya bulan berhenti." });
    if (v.endPeriod && v.endPeriod < v.startPeriod) ctx.addIssue({ code: "custom", path: ["endPeriod"], message: "Bulan berhenti harus setelah bulan mulai." });
  });

/** Ubah iuran (jadwal tidak bisa diubah — buat iuran baru bila perlu). */
export const updateDueSchema = z
  .object({
    version: z.number().int().min(0),
    name: z.string().trim().min(3, "Nama iuran minimal 3 karakter.").max(60).optional(),
    description: optionalText(300),
    endPeriod: periodSchema.nullable().optional(),
    dueDay: dueDaySchema.optional(),
    dueDate: dateSchema.nullable().optional(),
  })
  .strict();

/** Nominal baru berlaku mulai bulan tertentu (tagihan periode sebelumnya tidak berubah): amounts (per RT) atau components (per KK). */
export const createDueRateSchema = z
  .object({ effectiveFrom: periodSchema, amounts: amountsSchema.optional(), components: componentsSchema.optional() })
  .strict()
  .refine((v) => Boolean(v.amounts) !== Boolean(v.components), "Isi nominal per RT (amounts) atau rincian per KK (components).");

export const dueStatusQuery = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

// ───────────── Setoran RT ─────────────

/** Satu tagihan: iuran + periode ("2026-10", "2026", atau "ONCE"). */
const itemSchema = z
  .object({
    dueId: z.uuid("Iuran tidak valid."),
    period: z
      .string()
      .trim()
      .regex(/^(\d{4}(-(0[1-9]|1[0-2]))?|ONCE)$/, "Periode tidak valid."),
  })
  .strict();
const itemsSchema = z.array(itemSchema).min(1, "Pilih minimal satu tagihan.").max(36, "Maksimal 36 tagihan sekaligus.");

const itemsJson = z
  .string()
  .transform((v, ctx) => {
    try {
      return JSON.parse(v) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "items harus berupa JSON." });
      return z.NEVER;
    }
  })
  .pipe(itemsSchema);

/** Pengurus RT mengirim setoran (multipart): items (JSON), paidAt, method, note, file (bukti; wajib untuk transfer). */
export const submitDepositSchema = z
  .object({
    items: itemsJson,
    paidAt: dateSchema,
    method: z.enum(["CASH", "TRANSFER"], "Metode harus CASH atau TRANSFER."),
    note: optionalText(300),
  })
  .strict();

/** Admin RW mencatat setoran RT (multipart): rtId, items (JSON), paidAt, method, note, file (bukti opsional). */
export const recordDepositSchema = z
  .object({
    rtId: z.uuid("RT tidak valid."),
    items: itemsJson,
    paidAt: dateSchema,
    method: z.enum(["CASH", "TRANSFER"], "Metode harus CASH atau TRANSFER."),
    note: optionalText(300),
  })
  .strict();

const depositStatus = z.enum(["PENDING", "RECORDED", "REJECTED", "CANCELLED", "VOID"]);

export const listDepositsQuery = paginationSchema.extend({
  rtId: z.uuid().optional(),
  dueId: z.uuid().optional(),
  status: depositStatus.optional(),
});

export const myDepositsQuery = paginationSchema.extend({ status: depositStatus.optional() });

export const versionSchema = z.object({ version: z.number().int().min(0) }).strict();

export const voidSchema = z
  .object({ version: z.number().int().min(0), note: z.string().trim().min(5, "Alasan minimal 5 karakter.").max(500) })
  .strict();

// ───────────── Kas ─────────────

export const listTransactionsQuery = paginationSchema.extend({
  period: periodSchema.optional(),
  type: z.enum(["IN", "OUT"]).optional(),
  q: z.string().trim().max(100).optional(),
});

/** Transaksi manual (multipart): type, amount, description, date, file (bukti opsional). */
export const createTransactionSchema = z
  .object({
    type: z.enum(["IN", "OUT"], "Jenis harus pemasukan atau pengeluaran."),
    amount: money("Jumlah", 1),
    description: z.string().trim().min(3, "Keterangan minimal 3 karakter.").max(200, "Keterangan maksimal 200 karakter."),
    date: dateSchema,
  })
  .strict();

export const updateTransactionSchema = z
  .object({
    version: z.coerce.number().int().min(0),
    type: z.enum(["IN", "OUT"]).optional(),
    amount: money("Jumlah", 1).optional(),
    description: z.string().trim().min(3, "Keterangan minimal 3 karakter.").max(200).optional(),
    date: dateSchema.optional(),
    removeProof: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
  })
  .strict();

// ───────────── Laporan ─────────────

export const reportsQuery = z.object({ year: z.coerce.number().int().min(2000).max(2100).optional() });
export const exportQuery = z.object({ from: periodSchema, to: periodSchema }).refine((v) => v.from <= v.to, { message: "Bulan awal harus sebelum bulan akhir.", path: ["to"] });
