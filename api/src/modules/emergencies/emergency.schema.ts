import { z } from "zod";
import type { EmergencyCategory } from "@prisma/client";
import { paginationSchema } from "@/lib/validation";

export const EMERGENCY_STATUSES = ["ACTIVE", "HANDLING", "CANCELLED", "RESOLVED"] as const;

/** Kategori tombol darurat; label dipakai aplikasi warga, dashboard & isi notifikasi. */
export const EMERGENCY_CATEGORIES: Record<EmergencyCategory, string> = {
  HEALTH: "Butuh bantuan kesehatan",
  FIRE: "Butuh bantuan kebakaran",
  THEFT: "Butuh bantuan, ada maling",
  OTHER: "Butuh bantuan",
};

const baseFields = {
  category: z.enum(Object.keys(EMERGENCY_CATEGORIES) as [EmergencyCategory, ...EmergencyCategory[]], "Kategori darurat tidak valid."),
  message: z
    .string()
    .trim()
    .max(200, "Pesan maksimal 200 karakter.")
    .optional()
    .transform((v) => v || null),
};
const otherNeedsMessage = (v: { category: EmergencyCategory; message: string | null }) =>
  v.category !== "OTHER" || Boolean(v.message && v.message.length >= 3);
const otherMessageError = { message: "Tulis bantuan yang dibutuhkan (minimal 3 karakter).", path: ["message"] };

export const createEmergencySchema = z.object(baseFields).strict().refine(otherNeedsMessage, otherMessageError);
export type CreateEmergencyInput = z.output<typeof createEmergencySchema>;

/** Dari pengurus: lokasi kejadian wajib ditulis (akun pengurus tidak punya alamat rumah). */
export const createStaffEmergencySchema = z
  .object({
    ...baseFields,
    location: z.string().trim().min(3, "Tulis lokasi kejadian (minimal 3 karakter).").max(200, "Lokasi maksimal 200 karakter."),
  })
  .strict()
  .refine(otherNeedsMessage, otherMessageError);
export type CreateStaffEmergencyInput = z.output<typeof createStaffEmergencySchema>;

export const listEmergenciesQuery = paginationSchema.extend({
  status: z.enum(EMERGENCY_STATUSES).optional(),
  rtId: z.uuid("RT tidak valid.").optional(),
});
export type ListEmergenciesQuery = z.output<typeof listEmergenciesQuery>;

export const resolveEmergencySchema = z
  .object({ note: z.string().trim().max(300, "Catatan maksimal 300 karakter.").optional().transform((v) => v || null) })
  .strict();
