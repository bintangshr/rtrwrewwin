import { z } from "zod";
import { emailSchema, phoneSchema } from "@/lib/validation";

/** Buang awalan yang terlanjur diketik ("Kelurahan Sukamaju" → "Sukamaju"). */
const placeName = (label: string, prefixes: RegExp) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(prefixes, "").trim())
    .pipe(
      z
        .string()
        .min(2, `${label} minimal 2 karakter.`)
        .max(60, `${label} maksimal 60 karakter.`)
        .regex(/^[\p{L}\p{N} .,'()-]+$/u, `${label} hanya boleh huruf, angka, spasi, dan tanda baca umum.`),
    );

export const updateRwProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^RW\s?\d{1,3}$/, "Format nama RW: RW diikuti nomor, mis. RW 08.")
      .transform((v) => `RW ${v.replace(/\D/g, "").padStart(2, "0")}`),
    kelurahan: placeName("Kelurahan", /^(kelurahan|kel\.|desa)\s+/i),
    kecamatan: placeName("Kecamatan", /^(kecamatan|kec\.)\s+/i),
    kota: placeName("Kota/kabupaten", /^(kota|kabupaten|kab\.)\s+/i),
    kotaType: z.enum(["KOTA", "KABUPATEN"], "Jenis daerah harus KOTA atau KABUPATEN."),
    address: z.string().trim().max(200, "Alamat maksimal 200 karakter.").nullable(),
    phone: phoneSchema.nullable(),
    email: emailSchema.nullable(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export type UpdateRwProfileInput = z.output<typeof updateRwProfileSchema>;
