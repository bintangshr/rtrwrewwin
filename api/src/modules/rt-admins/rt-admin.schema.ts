import { z } from "zod";
import { PERMISSION_KEYS } from "@/lib/rbac";
import {
  emailSchema,
  nameSchema,
  paginationSchema,
  passwordSchema,
  phoneSchema,
  requiredIdSchema,
  usernameSchema,
} from "@/lib/validation";

const positionSchema = z.enum(["KETUA", "SEKRETARIS", "BENDAHARA", "STAF"], "Jabatan harus KETUA, SEKRETARIS, BENDAHARA, atau STAF.");

/** Nama jabatan untuk STAF, mis. "Wakil Ketua", "Seksi Keamanan". */
const titleSchema = z.string().trim().min(2, "Nama jabatan minimal 2 karakter.").max(60, "Nama jabatan maksimal 60 karakter.");
/** Izin per akun STAF (harus dalam batas izin RT dari Admin RW). */
const permissionsSchema = z.array(z.enum(PERMISSION_KEYS, "Izin tidak dikenal.")).max(PERMISSION_KEYS.length);

/** Data akun pengurus RT baru (dipakai saat membuat dan saat ganti pengurus). */
const accountFields = {
  name: nameSchema,
  username: usernameSchema,
  phone: phoneSchema,
  email: emailSchema.optional(),
  password: passwordSchema,
};

// .strict() menolak field tak dikenal (mis. "role", "passwordHash") — mencegah mass assignment.

export const createRtAdminSchema = z
  .object({
    rtId: requiredIdSchema("RT (rtId)"),
    position: positionSchema,
    title: titleSchema.optional(),
    permissions: permissionsSchema.optional(),
    ...accountFields,
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.position === "STAF" && !v.title) ctx.addIssue({ code: "custom", path: ["title"], message: "Nama jabatan wajib diisi untuk staf." });
    if (v.position !== "STAF" && (v.title || v.permissions)) {
      ctx.addIssue({ code: "custom", path: ["title"], message: "Nama jabatan & izin per akun hanya untuk staf." });
    }
  });

/** RT & jabatan tidak diubah lewat PATCH; gunakan "ganti pengurus" agar riwayatnya jelas. */
export const updateRtAdminSchema = z
  .object({
    name: nameSchema,
    username: usernameSchema,
    phone: phoneSchema,
    email: emailSchema.nullable(),
    active: z.boolean(),
    title: titleSchema,
    permissions: permissionsSchema,
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export const replaceRtAdminSchema = z.object(accountFields).strict();

export const listRtAdminsQuery = paginationSchema.extend({
  rtId: z.uuid("RT tidak valid.").optional(),
  position: positionSchema.optional(),
  q: z.string().trim().max(100).optional(),
  active: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});

export type CreateRtAdminInput = z.output<typeof createRtAdminSchema>;
export type UpdateRtAdminInput = z.output<typeof updateRtAdminSchema>;
export type ReplaceRtAdminInput = z.output<typeof replaceRtAdminSchema>;
export type ListRtAdminsQuery = z.output<typeof listRtAdminsQuery>;
