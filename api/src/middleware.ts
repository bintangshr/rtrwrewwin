import { NextResponse, type NextRequest } from "next/server";

// CORS untuk dashboard React (origin berbeda). Cookie refresh butuh credentials: true.
// Middleware berjalan di Edge runtime, jadi baca process.env langsung (bukan lib/env).

const allowedOrigins = () =>
  (process.env.CORS_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

function corsHeaders(origin: string | null): Record<string, string> {
  // `Vary: Origin` selalu dikirim (lihat securityHeaders) agar cache tidak menyajikan
  // respons CORS untuk origin yang salah, termasuk saat origin tidak diizinkan.
  if (!origin || !allowedOrigins().includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type",
    // Agar klien web (PWA warga & dashboard) bisa membaca nama file unduhan.
    "Access-Control-Expose-Headers": "Content-Disposition",
    "Access-Control-Max-Age": "600",
  };
}

export function middleware(req: NextRequest) {
  const headers = corsHeaders(req.headers.get("origin"));

  const securityHeaders: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    // API hanya mengembalikan JSON & file biner; tidak ada dokumen HTML yang perlu memuat sumber daya.
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    // Selalu Vary pada Origin (bukan hanya untuk origin yang diizinkan) agar cache tidak tercampur.
    Vary: "Origin",
  };
  if (process.env.NODE_ENV === "production") {
    securityHeaders["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }

  if (req.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: { ...headers, ...securityHeaders },
    });
  }

  const res = NextResponse.next();
  for (const [k, v] of Object.entries({ ...headers, ...securityHeaders })) {
    res.headers.set(k, v);
  }
  return res;
}

export const config = { matcher: "/api/:path*" };
