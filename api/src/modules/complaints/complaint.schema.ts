import { z } from "zod";
import type { ComplaintCategory, ComplaintType } from "@prisma/client";
import { paginationSchema } from "@/lib/validation";

export const COMPLAINT_STATUSES = ["NEW", "IN_PROGRESS", "DONE", "REJECTED"] as const;

/** Jenis masukan: kritik & saran cukup ditanggapi (tanpa tahap "diproses"); laporan ditangani seperti pengaduan. */
export const COMPLAINT_TYPES: Record<ComplaintType, string> = {
  CRITIQUE: "Kritik",
  SUGGESTION: "Saran",
  REPORT: "Laporan",
};
const typeEnum = z.enum(Object.keys(COMPLAINT_TYPES) as [ComplaintType, ...ComplaintType[]], "Jenis masukan tidak valid.");

/** Kategori laporan (sesuai proposal); label dipakai aplikasi warga & dashboard. */
export const COMPLAINT_CATEGORIES: Record<ComplaintCategory, string> = {
  ENVIRONMENT: "Lingkungan",
  CLEANLINESS: "Kebersihan",
  INFRASTRUCTURE: "Infrastruktur",
  SERVICE: "Pelayanan",
  FACILITY: "Fasilitas umum",
  SECURITY: "Keamanan",
  OTHER: "Lainnya",
};
/** Kode kategori lama masih diterima sementara (aplikasi versi lama): DRAINAGE → INFRASTRUCTURE, ORDER → ENVIRONMENT. */
const LEGACY_CATEGORIES: Record<string, ComplaintCategory> = { DRAINAGE: "INFRASTRUCTURE", ORDER: "ENVIRONMENT" };
const categoryEnum = z.preprocess(
  (v) => (typeof v === "string" && LEGACY_CATEGORIES[v]) || v,
  z.enum(Object.keys(COMPLAINT_CATEGORIES) as [ComplaintCategory, ...ComplaintCategory[]], "Kategori tidak valid."),
);

/** Status "Selesai" untuk kritik/saran ditampilkan sebagai "Ditanggapi". */
export const isFeedback = (type: ComplaintType) => type !== "REPORT";

export const listComplaintsQuery = paginationSchema.extend({
  status: z.enum(COMPLAINT_STATUSES).optional(),
  type: typeEnum.optional(),
  category: categoryEnum.optional(),
  rtId: z.uuid("RT tidak valid.").optional(),
  q: z.string().trim().max(100).optional(),
});
export type ListComplaintsQuery = z.output<typeof listComplaintsQuery>;

/**
 * Masukan baru dari warga (field teks multipart). `type` bawaan REPORT (aplikasi lama).
 * Laporan wajib berkategori; kritik/saran tanpa kategori (disimpan OTHER), foto & lokasi opsional.
 */
export const createComplaintSchema = z
  .object({
    type: typeEnum.default("REPORT"),
    category: categoryEnum.optional(),
    title: z.string().trim().min(5, "Judul minimal 5 karakter.").max(120, "Judul maksimal 120 karakter."),
    description: z.string().trim().min(10, "Isi pengaduan minimal 10 karakter.").max(2000, "Isi pengaduan maksimal 2000 karakter."),
    location: z
      .string()
      .trim()
      .max(200, "Lokasi maksimal 200 karakter.")
      .optional()
      .transform((v) => v || null),
  })
  .strict()
  .refine((v) => v.type !== "REPORT" || v.category, { message: "Pilih kategori laporan.", path: ["category"] })
  .transform((v) => ({ ...v, category: v.type === "REPORT" ? v.category! : ("OTHER" as const) }));

const version = z.coerce.number().int().min(0);
const note = (min: number, label: string) =>
  z.string().trim().min(min, `${label} minimal ${min} karakter.`).max(1000, `${label} maksimal 1000 karakter.`);

/** Baru → Diproses; catatan opsional. */
export const processSchema = z
  .object({
    version,
    note: note(0, "Catatan")
      .optional()
      .transform((v) => v || undefined),
  })
  .strict();

/** Selesai: catatan wajib (foto bukti opsional, dikirim sebagai multipart). */
export const resolveSchema = z.object({ version, note: note(5, "Catatan penyelesaian") }).strict();

/** Ditolak: alasan wajib. */
export const rejectSchema = z.object({ version, note: note(5, "Alasan penolakan") }).strict();
