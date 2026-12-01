import type { Me, ModuleKey } from "@/lib/types";

/** Tentukan tujuan pencarian global dari placeholder topbar (NIK / nama / nomor surat / PGD). */
export function globalSearchPath(raw: string, me: Me): string {
  const q = raw.trim();
  const enc = encodeURIComponent(q);
  const has = (m: ModuleKey) => me.modules.includes(m);

  if (!q) {
    if (has("households")) return "/warga";
    if (has("letters")) return "/surat";
    if (has("complaints")) return "/pengaduan";
    return "/";
  }

  if (/^pgd[\s-]?\d*/i.test(q) || /^pengaduan/i.test(q)) {
    return has("complaints") ? `/pengaduan?q=${enc}` : fallback(enc, me);
  }

  // Nomor registrasi / pola surat umum, atau kata kunci eksplisit.
  if (/surat|reg\.?\s*no/i.test(q) || /\d{2,}\/\w+\/\d{4}/i.test(q) || /^[A-Z]{2,}-\d+/i.test(q)) {
    return has("letters") ? `/surat?q=${enc}` : fallback(enc, me);
  }

  // NIK 16 digit → warga.
  if (/^\d{16}$/.test(q.replace(/\s/g, ""))) {
    return has("households") ? `/warga?q=${enc}` : fallback(enc, me);
  }

  if (has("households")) return `/warga?q=${enc}`;
  return fallback(enc, me);
}

function fallback(enc: string, me: Me): string {
  if (me.modules.includes("letters")) return `/surat?q=${enc}`;
  if (me.modules.includes("complaints")) return `/pengaduan?q=${enc}`;
  if (me.modules.includes("households")) return `/warga?q=${enc}`;
  return "/";
}
