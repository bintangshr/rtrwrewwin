import type { NextRequest } from "next/server";

/**
 * IP klien yang tepercaya untuk rate limit & audit.
 *
 * `X-Forwarded-For` bisa dipalsukan klien, jadi elemen PERTAMA tidak boleh dipakai.
 * Dengan satu reverse proxy (nginx) di depan:
 *   proxy_set_header X-Real-IP        $remote_addr;
 *   proxy_set_header X-Forwarded-For  $proxy_add_x_forwarded_for;  # IP asli diletakkan di hop TERAKHIR
 * Maka `X-Real-IP` berisi IP socket asli, dan hop terakhir XFF = IP yang dilihat nginx.
 * Keduanya tidak bisa dipalsukan karena ditimpa nginx. Contoh nginx: `deploy/nginx.conf`.
 */
export function clientIp(req: NextRequest): string | null {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded.split(",").map((h) => h.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }
  return null;
}

export function requestMeta(req: NextRequest) {
  return {
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
  };
}
