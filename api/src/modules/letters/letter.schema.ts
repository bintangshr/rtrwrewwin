import { z } from "zod";
import { paginationSchema } from "@/lib/validation";
import type { TemplateField } from "@/modules/letter-templates/letter-template.schema";

export const LETTER_STATUSES = ["WAIT_RT", "WAIT_RW", "REVISION_CITIZEN", "SIGNED", "REJECTED"] as const;

export const listLettersQuery = paginationSchema.extend({
  status: z.enum(LETTER_STATUSES).optional(),
  /** Surat yang menunggu tindakan pengguna ini. */
  mine: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  rtId: z.uuid("RT tidak valid.").optional(),
  q: z.string().trim().max(100).optional(),
});
export type ListLettersQuery = z.output<typeof listLettersQuery>;

/** Posisi TTD pada PDF eksternal (relatif halaman, asal kiri–bawah). */
/** Posisi cap RW (pusat, 0–1 dari kiri/bawah) di halaman yang sama dengan TTD RW. */
export const stampPlacementSchema = z
  .object({
    nx: z.number().min(0).max(1),
    ny: z.number().min(0).max(1),
    scale: z.number().min(0.3).max(3).optional(),
  })
  .strict();

export const signPlacementSchema = z
  .object({
    nx: z.number().min(0).max(1),
    ny: z.number().min(0).max(1),
    page: z.number().int().min(0).optional(),
    scale: z.number().min(0.3).max(3).optional(),
    /** Hanya untuk TTD RW; tanpa ini cap ditaruh di sebelah TTD seperti sebelumnya. */
    stamp: stampPlacementSchema.optional(),
  })
  .strict();
export type SignPlacementInput = z.output<typeof signPlacementSchema>;

/** Surat template: geser (cm) dari titik penanda di surat (+ kanan / bawah) dan skala ukuran bawaan. */
const docSlotSchema = z
  .object({
    dxCm: z.number().min(-15).max(15),
    dyCm: z.number().min(-15).max(15),
    scale: z.number().min(0.3).max(3),
  })
  .strict();

export const docLayoutSchema = z.object({ signature: docSlotSchema, stamp: docSlotSchema.optional() }).strict();
export type DocLayoutInput = z.output<typeof docLayoutSchema>;

/** `version` dari detail surat — mencegah dua orang memproses surat yang sama bersamaan. */
export const signSchema = z
  .object({
    version: z.number().int().min(0),
    /** Wajib untuk surat PDF eksternal: posisi TTD hasil geser di pratinjau. */
    placement: signPlacementSchema.optional(),
    /** Opsional untuk surat template: posisi & ukuran TTD (dan cap saat TTD RW) hasil geser di pratinjau. */
    layout: docLayoutSchema.optional(),
  })
  .strict();
export const noteSchema = z
  .object({
    version: z.number().int().min(0),
    note: z.string().trim().min(5, "Catatan minimal 5 karakter.").max(1000, "Catatan maksimal 1000 karakter."),
  })
  .strict();
export const bulkSignSchema = z.object({ ids: z.array(z.uuid()).min(1, "Pilih minimal satu surat.").max(50, "Maksimal 50 surat sekaligus.") }).strict();

/**
 * Validasi isian warga terhadap definisi field template:
 * hanya kunci yang dikenal, wajib terisi, tipe & panjang sesuai.
 */
export function validateFieldValues(fields: TemplateField[], raw: unknown) {
  const shape: Record<string, z.ZodType<string>> = {};
  for (const f of fields) {
    // Isian yang tidak dikirim dianggap kosong, agar pesan untuk isian wajib tetap "wajib diisi".
    let s = z.string(`${f.label} harus berupa teks.`).trim();
    const max = f.maxLength ?? (f.type === "textarea" ? 2000 : 500);
    s = s.max(max, `${f.label} maksimal ${max} karakter.`);
    let field: z.ZodType<string> = s;
    if (f.type === "date") {
      field = s.refine((v) => !v || !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && v === new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10), `${f.label} harus tanggal kalender yang valid (YYYY-MM-DD).`);
    }
    if (f.type === "number") field = s.regex(/^(-?\d+(\.\d+)?)?$/, `${f.label} harus berupa angka.`);
    const checked = f.required ? field.refine((v) => v.length > 0, `${f.label} wajib diisi.`) : field;
    shape[f.key] = z.preprocess((v) => v ?? "", checked) as z.ZodType<string>;
  }
  return z.object(shape).strict().parse(raw ?? {});
}
