// Rate limit sederhana di memori (satu proses Node / PM2 instance).
// Produksi multi-instance: set sticky session ATAU ganti backend ke Redis (lihat deploy/README.md).
// Tanpa store bersama, tiap proses punya bucket sendiri — limit efektif ≈ limit × jumlah instance.

type Bucket = { hits: number[]; expiresAt: number };
const buckets = new Map<string, Bucket>();

// Sapu entri kedaluwarsa secara berkala agar Map tidak tumbuh tanpa batas
// (kunci rate limit bisa berasal dari IP/identifier yang sangat banyak).
let opsSinceSweep = 0;
const SWEEP_EVERY = 500;

function sweep(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.expiresAt <= now) buckets.delete(key);
  }
}

/**
 * Mengembalikan false bila `key` sudah melewati `limit` percobaan dalam `windowMs`.
 * Percobaan yang sudah diblokir TIDAK dihitung lagi, sehingga window tetap bisa kedaluwarsa
 * (spam terus-menerus tidak memperpanjang blokir selamanya).
 */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (++opsSinceSweep >= SWEEP_EVERY) {
    opsSinceSweep = 0;
    sweep(now);
  }
  const recent = (buckets.get(key)?.hits ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, { hits: recent, expiresAt: now + windowMs });
    return false;
  }
  recent.push(now);
  buckets.set(key, { hits: recent, expiresAt: now + windowMs });
  return true;
}

/** Cek tanpa mencatat: masih di bawah `limit` dalam `windowMs`? Pasangkan dengan `record` setelah aksi berhasil. */
export function allowed(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  return (buckets.get(key)?.hits ?? []).filter((t) => now - t < windowMs).length < limit;
}

/** Catat satu aksi yang berhasil (untuk batas yang hanya menghitung keberhasilan). */
export function record(key: string, windowMs: number) {
  const now = Date.now();
  const recent = (buckets.get(key)?.hits ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  buckets.set(key, { hits: recent, expiresAt: now + windowMs });
}

export function reset(key: string) {
  buckets.delete(key);
}
