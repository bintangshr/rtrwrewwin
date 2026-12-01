import { z } from "zod";
import type { AnnouncementCategory } from "@prisma/client";
import { paginationSchema } from "@/lib/validation";

/** Kategori pengumuman; label dipakai dashboard & aplikasi warga. */
export const ANNOUNCEMENT_CATEGORIES: Record<AnnouncementCategory, string> = {
  GENERAL: "Umum",
  EVENT: "Kegiatan",
  ENVIRONMENT: "Lingkungan",
  ADMINISTRATION: "Administrasi",
  SECURITY: "Keamanan",
};
export const announcementCategory = z.enum(
  Object.keys(ANNOUNCEMENT_CATEGORIES) as [AnnouncementCategory, ...AnnouncementCategory[]],
  "Kategori pengumuman tidak valid.",
);

export const listAnnouncementsQuery = paginationSchema.extend({
  /** Pembuat: RW atau RT. */
  from: z.enum(["RW", "RT"]).optional(),
  /** Admin RW: pengumuman dari RT tertentu. */
  rtId: z.uuid("RT tidak valid.").optional(),
  q: z.string().trim().max(100).optional(),
  category: announcementCategory.optional(),
});
export type ListAnnouncementsQuery = z.output<typeof listAnnouncementsQuery>;

/** Daftar UUID RT dipisah koma (isian multipart / query). */
const rtIdList = z
  .string()
  .trim()
  .transform((v) => [...new Set(v.split(",").map((s) => s.trim()).filter(Boolean))])
  .pipe(z.array(z.uuid("RT tidak valid.")).max(50));

const boolText = z.enum(["true", "false"]).transform((v) => v === "true");

const title = z.string().trim().min(3, "Judul minimal 3 karakter.").max(150, "Judul maksimal 150 karakter.");
const body = z.string().trim().min(5, "Isi minimal 5 karakter.").max(5000, "Isi maksimal 5000 karakter.");

/**
 * Terbitkan (multipart): title, body, category, targetAll, rtIds, file (gambar opsional).
 * `category` bawaan GENERAL selama dashboard/aplikasi lama belum mengirimnya.
 * Penerima hanya dipakai Admin RW; Admin RT selalu ke RT-nya sendiri.
 */
export const createAnnouncementSchema = z
  .object({
    title,
    body,
    category: announcementCategory.default("GENERAL"),
    targetAll: boolText.optional(),
    rtIds: rtIdList.optional(),
  })
  .strict();
export type CreateAnnouncementInput = z.output<typeof createAnnouncementSchema>;

/** Ubah (multipart): version, title?, body?, category?, removeImage?, file (gambar pengganti). Penerima tidak bisa diubah. */
export const updateAnnouncementSchema = z
  .object({
    version: z.coerce.number().int().min(0),
    title: title.optional(),
    body: body.optional(),
    category: announcementCategory.optional(),
    removeImage: boolText.optional(),
  })
  .strict();
export type UpdateAnnouncementInput = z.output<typeof updateAnnouncementSchema>;

export const reachQuery = z
  .object({
    targetAll: boolText.optional(),
    rtIds: rtIdList.optional(),
  })
  .strict();
