import { z } from "zod";

export { changePasswordSchema } from "@/modules/users/user.schema";

/** Login: `identifier` = No. HP atau NIK kepala keluarga. `phone` tetap diterima (nama field lama). */
export const wargaLoginSchema = z
  .object({
    identifier: z.string().trim().min(1, "No. HP atau NIK wajib diisi.").max(32).optional(),
    phone: z.string().trim().min(1, "No. HP atau NIK wajib diisi.").max(32).optional(),
    password: z.string().min(1, "Password wajib diisi.").max(128),
  })
  .refine((v) => v.identifier || v.phone, { path: ["identifier"], message: "No. HP atau NIK wajib diisi." })
  .transform(({ identifier, phone, password }) => ({ identifier: (identifier ?? phone)!, password }));

export const wargaRefreshSchema = z.object({
  refreshToken: z.string().min(1, "refreshToken wajib diisi.").max(256),
});

/** "Lupa password": hanya No. HP. */
export const forgotPasswordSchema = z.object({ phone: z.string().trim().min(8, "Nomor HP tidak valid.").max(32) }).strict();

/** Token FCM perangkat. */
export const deviceSchema = z
  .object({
    token: z.string().trim().min(20, "Token perangkat tidak valid.").max(4096),
    platform: z.enum(["ANDROID", "IOS", "WEB"], "Platform harus ANDROID, IOS, atau WEB."),
  })
  .strict();
export const removeDeviceSchema = z.object({ token: z.string().trim().min(1).max(4096) }).strict();

/** Tandai notifikasi dibaca: `ids` tertentu, atau semua bila dikosongkan. */
export const readNotificationsSchema = z.object({ ids: z.array(z.uuid()).min(1).max(200).optional() }).strict();
