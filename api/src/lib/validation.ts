import type { NextRequest } from "next/server";
import { z } from "zod";
import { assertContentLength, errors } from "./errors";

// ───────────── Skema bersama ─────────────

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._]{3,32}$/, "Username 3–32 karakter: huruf kecil, angka, titik, atau garis bawah.");

/** Ubah 0812…, 812…, 62812…, +62 812-… menjadi format E.164 (+62812…) agar konsisten untuk WhatsApp. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/[\s\-().]/g, "");
  if (digits.startsWith("+62")) return digits;
  if (digits.startsWith("62")) return `+${digits}`;
  if (digits.startsWith("0")) return `+62${digits.slice(1)}`;
  // 8xxxxxxxxxx (tanpa 0) umum di keyboard HP — samakan ke +62.
  if (/^8\d{7,12}$/.test(digits)) return `+62${digits}`;
  return digits;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .pipe(z.string().regex(/^\+628\d{7,12}$/, "Nomor HP tidak valid (contoh: 081234567890)."));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Email tidak valid."));

/** NIK & No. KK: tepat 16 digit angka. Spasi/titik pemisah dibuang dulu. */
const sixteenDigits = (label: string) =>
  z
    .string(`${label} wajib diisi.`)
    .transform((v) => v.replace(/[\s.\-]/g, ""))
    .pipe(z.string().regex(/^\d{16}$/, `${label} harus 16 digit angka.`));

export const nikSchema = sixteenDigits("NIK");
export const kkNumberSchema = sixteenDigits("No. KK");

/** Tanggal format YYYY-MM-DD → Date (UTC tengah malam). */
export const dateSchema = z.iso.date("Format tanggal YYYY-MM-DD.").transform((v) => new Date(`${v}T00:00:00Z`));

/** Tanggal lahir: tidak boleh di masa depan atau lebih dari 130 tahun lalu. */
export const birthDateSchema = dateSchema.refine((d) => {
  const now = Date.now();
  return d.getTime() <= now && d.getTime() > now - 130 * 365.25 * 24 * 3600 * 1000;
}, "Tanggal lahir tidak masuk akal.");

/** ID relasi wajib, mis. rtId: kosong → "wajib dipilih", format salah → "tidak valid". */
export const requiredIdSchema = (label: string) =>
  z
    .string(`${label} wajib dipilih.`)
    .trim()
    .min(1, `${label} wajib dipilih.`)
    .pipe(z.uuid(`${label} tidak valid.`));

export const nameSchema = z.string().trim().min(2, "Nama minimal 2 karakter.").max(100);

/** Batas atas 128 mencegah beban hashing berlebihan dari input sangat panjang. */
const COMMON_PASSWORDS = new Set(["password1", "password123", "wargaawal1", "rw08-dev-123", "admin123", "qwerty123", "12345678"]);

export const passwordSchema = z
  .string()
  .trim()
  .min(8, "Password minimal 8 karakter.")
  .max(128, "Password maksimal 128 karakter.")
  .regex(/[A-Za-z]/, "Password harus mengandung huruf.")
  .regex(/\d/, "Password harus mengandung angka.")
  .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), "Password terlalu umum. Gunakan kombinasi yang tidak mudah ditebak.");

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ───────────── Parser request ─────────────

/** Batas body JSON. Cukup untuk data URL tanda tangan (≤ 1 MB → ±1,4 MB base64). */
const MAX_JSON_BYTES = 2 * 1024 * 1024;

/** Parse body JSON; body terlalu besar → 413, bukan JSON → 400, isian salah → 422. */
export async function parseBody<T extends z.ZodType>(req: NextRequest, schema: T): Promise<z.output<T>> {
  assertContentLength(req, MAX_JSON_BYTES);
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw errors.badRequest("Body harus berupa JSON yang valid.");
  }
  return schema.parse(raw);
}

/** Parse query string; parameter kosong (`?rtId=`) dianggap tidak diisi. */
export function parseQuery<T extends z.ZodType>(req: NextRequest, schema: T): z.output<T> {
  const entries = [...req.nextUrl.searchParams].filter(([, value]) => value.trim() !== "");
  return schema.parse(Object.fromEntries(entries));
}

/** ID di URL harus UUID; selain itu dianggap tidak ditemukan (tidak membocorkan detail). */
export function parseId(id: string): string {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw errors.notFound();
  return parsed.data;
}
