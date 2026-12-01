import { z } from "zod";
import { emailSchema, nameSchema } from "@/lib/validation";

export { changePasswordSchema } from "@/modules/users/user.schema";

/** Yang boleh diubah pengurus sendiri. No. HP & username (identitas login) hanya diubah Admin RW. */
export const updateProfileSchema = z
  .object({
    name: nameSchema,
    email: emailSchema.nullable(),
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"], "Tema harus LIGHT, DARK, atau SYSTEM."),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

/** Tanda tangan hasil gambar di kanvas, dikirim sebagai data URL PNG. */
export const drawnSignatureSchema = z
  .object({ dataUrl: z.string().min(1, "dataUrl wajib diisi.").max(1_500_000, "Gambar tanda tangan terlalu besar.") })
  .strict();

export type UpdateProfileInput = z.output<typeof updateProfileSchema>;
