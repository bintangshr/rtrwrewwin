import { z } from "zod";
import { passwordSchema } from "@/lib/validation";

/** Admin RW mengatur password baru untuk akun pengurus (RW maupun RT). */
export const setPasswordSchema = z.object({ password: passwordSchema }).strict();

/** Pemilik akun (pengurus atau warga) mengganti password sendiri. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password lama wajib diisi.").max(128),
    newPassword: passwordSchema,
  })
  .strict()
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Password baru harus berbeda dari password lama.",
  });
