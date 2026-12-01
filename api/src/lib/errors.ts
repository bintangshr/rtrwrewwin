import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

/** Format error API: {"code":"FORBIDDEN_SCOPE","message":"…"} */
export class ApiError extends Error {
  constructor(
    public status: 400 | 401 | 403 | 404 | 409 | 411 | 413 | 422 | 429 | 500,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const errors = {
  badRequest: (message = "Permintaan tidak valid.") => new ApiError(400, "BAD_REQUEST", message),
  unauthorized: (message = "Silakan login terlebih dahulu.") => new ApiError(401, "UNAUTHORIZED", message),
  forbidden: (message = "Anda tidak memiliki izin untuk aksi ini.") => new ApiError(403, "FORBIDDEN", message),
  forbiddenScope: (message = "Data ini di luar cakupan RT Anda.") => new ApiError(403, "FORBIDDEN_SCOPE", message),
  notFound: (message = "Data tidak ditemukan.") => new ApiError(404, "NOT_FOUND", message),
  conflict: (message = "Data sudah berubah, muat ulang lalu coba lagi.") => new ApiError(409, "CONFLICT", message),
  lengthRequired: (message = "Panjang data (Content-Length) wajib disertakan.") =>
    new ApiError(411, "LENGTH_REQUIRED", message),
  payloadTooLarge: (message = "Data yang dikirim terlalu besar.") => new ApiError(413, "PAYLOAD_TOO_LARGE", message),
  tooManyRequests: (message = "Terlalu banyak percobaan, coba lagi nanti.") =>
    new ApiError(429, "TOO_MANY_REQUESTS", message),
};

/**
 * Tolak body tanpa Content-Length (request chunked tidak dibatasi → DoS memori) atau yang melebihi `maxBytes`.
 * Panjang sebenarnya tetap perlu dibatasi di nginx (`client_max_body_size`); ini lapisan kedua di aplikasi.
 */
export function assertContentLength(req: { headers: { get(name: string): string | null } }, maxBytes: number): void {
  const header = req.headers.get("content-length");
  if (header === null) throw errors.lengthRequired();
  const len = Number(header);
  if (!Number.isFinite(len) || len < 0) throw errors.badRequest("Content-Length tidak valid.");
  if (len > maxBytes) throw errors.payloadTooLarge();
}

export function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    // Klien perlu tahu kapan boleh mencoba lagi setelah kena rate limit.
    const headers = err.status === 429 ? { "Retry-After": "60" } : undefined;
    return NextResponse.json(
      { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
      { status: err.status, headers },
    );
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join("."), message: zodMessage(i) }));
    // Pesan utama langsung menyebut isian pertama yang salah; daftar lengkap ada di `details`.
    const first = details[0];
    const more = details.length > 1 ? ` (+${details.length - 1} isian lain)` : "";
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        message: first ? `${first.path ? `${first.path}: ` : ""}${first.message}${more}` : "Isian tidak valid.",
        details,
      },
      { status: 422 },
    );
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return NextResponse.json({ code: "DUPLICATE", message: "Data sudah terdaftar." }, { status: 409 });
    }
    // Record target tidak ada (mis. sudah terhapus) → 404, bukan 500.
    if (err.code === "P2025") {
      return NextResponse.json({ code: "NOT_FOUND", message: "Data tidak ditemukan." }, { status: 404 });
    }
    // Pelanggaran foreign key (relasi masih dipakai / induk tidak ada) → 409.
    if (err.code === "P2003") {
      return NextResponse.json({ code: "CONFLICT", message: "Data masih terkait dengan data lain." }, { status: 409 });
    }
    // P2034 = konflik transaksi; P2010 dengan kode SQL 40001 = sama, tetapi dari query mentah.
    if (err.code === "P2034" || (err.code === "P2010" && (err.meta as { code?: string } | undefined)?.code === "40001")) {
      return errorResponse(errors.conflict());
    }
    // Error Prisma lain: log ringkas (hindari membocorkan argumen query yang bisa memuat PII ke log).
    console.error(`Prisma ${err.code}: ${err.message.split("\n").pop()}`);
    return NextResponse.json({ code: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server." }, { status: 500 });
  }
  console.error(err instanceof Error ? (err.stack ?? err.message) : err);
  return NextResponse.json({ code: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server." }, { status: 500 });
}

/** Pesan bawaan Zod (bahasa Inggris) untuk kasus umum diganti Bahasa Indonesia; pesan khusus skema dipertahankan. */
function zodMessage(issue: ZodError["issues"][number]): string {
  if (issue.code === "unrecognized_keys") return `Field tidak dikenal: ${issue.keys.join(", ")}.`;
  if (issue.code === "invalid_type" && issue.message.startsWith("Invalid input")) {
    return issue.message.includes("received undefined") ? "Wajib diisi." : `Harus berupa ${issue.expected}.`;
  }
  return issue.message;
}

type RouteCtx<P> = { params: Promise<P> };

/** Membungkus route handler agar semua error dikembalikan dalam format standar. */
export function handler<P = Record<string, string>>(
  fn: (req: NextRequest, ctx: RouteCtx<P>) => Promise<Response>,
) {
  return async (req: NextRequest, ctx: RouteCtx<P>) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/**
 * Ubah pelanggaran unique Prisma (P2002) menjadi 409 dengan nama kolom yang mudah dipahami.
 * `labels` memetakan nama field Prisma → label, mis. { phone: "Nomor HP" }.
 */
export function uniqueViolation(err: unknown, labels: Record<string, string>): unknown {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    // Prisma melaporkan nama kolom database (snake_case, mis. "nik_hash") → samakan ke nama field.
    const target = ((err.meta?.target as string[] | undefined)?.[0] ?? "").replace(/_([a-z])/g, (_, c: string) =>
      c.toUpperCase(),
    );
    const label = labels[target] ?? "Data";
    return new ApiError(409, "DUPLICATE", `${label} sudah terdaftar.`, { field: target });
  }
  return err;
}
