// Format tampilan Bahasa Indonesia (tanggal "3 Oktober 2026", WIB).

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** Tanggal panjang zona WIB, mis. "3 Oktober 2026". */
export function formatDateId(date: Date): string {
  const wib = new Date(date.getTime() + 7 * 3600 * 1000);
  return `${wib.getUTCDate()} ${MONTHS[wib.getUTCMonth()]} ${wib.getUTCFullYear()}`;
}

/** Untuk kolom DATE (tanpa jam): dibaca apa adanya, tanpa geser zona waktu. */
export function formatDateOnlyId(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}
