import { z } from "zod";

const base64Key = z
  .string()
  .min(1, "wajib diisi (jalankan: npm run keys:generate)")
  .refine((v) => Buffer.from(v, "base64").length === 32, "harus 32 byte dalam base64");

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  JWT_ACCESS_SECRET: base64Key,
  DATA_ENCRYPTION_KEY: base64Key,
  NIK_HMAC_KEY: base64Key,
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /**
   * Atribut Secure pada cookie refresh dashboard. Bawaan: aktif di production.
   * Set "false" HANYA sementara bila server diakses lewat HTTP tanpa HTTPS (mis. via IP + port).
   */
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  /** Alamat publik verifikasi surat (dicetak sebagai QR). */
  PUBLIC_VERIFY_URL: z.string().url().default("http://localhost:4000/api/v1/verify"),
  /** Lokasi soffice bila LibreOffice tidak terpasang di lokasi standar (opsional). */
  LIBREOFFICE_PATH: z.string().optional(),
  /**
   * Push notification aplikasi warga (Firebase Cloud Messaging, HTTP v1) — dari file service account Firebase.
   * Bila kosong, notifikasi tetap tersimpan di kotak notifikasi aplikasi tetapi tidak dikirim sebagai push.
   */
  FCM_PROJECT_ID: z.string().optional(),
  FCM_CLIENT_EMAIL: z.string().optional(),
  FCM_PRIVATE_KEY: z.string().optional(),
});

let cached: z.infer<typeof schema> | undefined;

/** Membaca & memvalidasi env saat pertama dipakai, agar `next build` tidak gagal tanpa .env. */
export function env() {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Konfigurasi .env tidak valid — ${issues}`);
    }
    assertProductionConfig(parsed.data);
    cached = parsed.data;
  }
  return cached;
}

/** Tolak konfigurasi berbahaya di production (cookie non-Secure, serta CORS/QR yang masih menunjuk localhost). */
function assertProductionConfig(e: z.infer<typeof schema>) {
  if (e.NODE_ENV !== "production") return;
  const bad: string[] = [];
  if (e.COOKIE_SECURE === "false") bad.push("COOKIE_SECURE=false tidak boleh di production (butuh HTTPS)");
  if (/localhost|127\.0\.0\.1/.test(e.PUBLIC_VERIFY_URL)) bad.push("PUBLIC_VERIFY_URL masih menunjuk localhost");
  if (!e.CORS_ORIGINS.trim() || /localhost|127\.0\.0\.1/.test(e.CORS_ORIGINS)) {
    bad.push("CORS_ORIGINS belum diisi origin produksi");
  }
  if (bad.length) throw new Error(`Konfigurasi production tidak aman — ${bad.join("; ")}`);
}

/** Cookie hanya dikirim lewat HTTPS: mengikuti COOKIE_SECURE bila diisi, selain itu aktif di production. */
export const cookieSecure = () => {
  const { COOKIE_SECURE, NODE_ENV } = env();
  return COOKIE_SECURE ? COOKIE_SECURE === "true" : NODE_ENV === "production";
};

export const corsOrigins = () =>
  env()
    .CORS_ORIGINS.split(",")
    .map((o) => o.trim())
    .filter(Boolean);
