import { z } from "zod";

// Format nomor surat, mis. "{no}/RW08/{bulan_romawi}/{tahun}" → "007/RW08/X/2026".

export const LETTER_NUMBER_TOKENS = {
  no: "Nomor urut per tahun, 3 digit (001)",
  bulan: "Bulan 2 digit (01–12)",
  bulan_romawi: "Bulan angka Romawi (I–XII)",
  tahun: "Tahun 4 digit",
  rt: "Nomor RT pemohon, 2 digit (01)",
} as const;
type Token = keyof typeof LETTER_NUMBER_TOKENS;

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

export const letterNumberFormatSchema = z
  .string()
  .trim()
  .min(4, "Format nomor surat terlalu pendek.")
  .max(100, "Format nomor surat maksimal 100 karakter.")
  .refine((f) => f.includes("{no}"), "Format wajib memuat {no} (nomor urut).")
  .refine((f) => f.includes("{tahun}"), "Format wajib memuat {tahun} agar nomor tidak bentrok di tahun berikutnya.")
  .refine(
    (f) => /^(?:[A-Za-z0-9 ./_-]|\{(?:no|bulan|bulan_romawi|tahun|rt)\})+$/.test(f),
    `Hanya huruf, angka, spasi, . / _ - dan penanda ${Object.keys(LETTER_NUMBER_TOKENS)
      .map((t) => `{${t}}`)
      .join(" ")}.`,
  );

/** Tanggal mengikuti zona waktu WIB. */
export function formatLetterNumber(format: string, opts: { sequence: number; date: Date; rtCode?: string }) {
  const wib = new Date(opts.date.getTime() + 7 * 3600 * 1000);
  const month = wib.getUTCMonth();
  const values: Record<Token, string> = {
    no: String(opts.sequence).padStart(3, "0"),
    bulan: String(month + 1).padStart(2, "0"),
    bulan_romawi: ROMAN[month],
    tahun: String(wib.getUTCFullYear()),
    rt: (opts.rtCode ?? "").replace(/\D/g, "").padStart(2, "0"),
  };
  return format.replace(/\{(no|bulan|bulan_romawi|tahun|rt)\}/g, (_, t: Token) => values[t]);
}
