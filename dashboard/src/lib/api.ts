// Klien API. Token akses hanya disimpan di memori (bukan localStorage) agar tidak bisa dicuri lewat XSS;
// sesi dipulihkan lewat cookie refresh httpOnly yang dikelola server.

// Produksi tanpa VITE_API_URL (atau string kosong): same-origin via nginx.
// Jangan bake localhost dari .env lokal ke `vite build` — pakai .env.production.
const fromEnv = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/$/, "");
export const API_URL =
  fromEnv ||
  (import.meta.env.PROD ? `${window.location.origin}/api/v1` : "http://localhost:4000/api/v1");

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

// ───────────── Token di memori ─────────────

let accessToken: string | null = null;
const expiredListeners = new Set<() => void>();

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
export const hasAccessToken = () => accessToken !== null;

/** Dipanggil saat sesi tidak bisa dipulihkan (refresh gagal) → aplikasi kembali ke halaman login. */
export function onSessionExpired(fn: () => void) {
  expiredListeners.add(fn);
  return () => {
    expiredListeners.delete(fn);
  };
}

/** Data di server berubah oleh orang lain (409): pendengar memuat ulang cache agar konflik tidak berulang. */
const conflictListeners = new Set<() => void>();
export function onConflict(fn: () => void) {
  conflictListeners.add(fn);
  return () => {
    conflictListeners.delete(fn);
  };
}

// ───────────── Refresh token (satu permintaan untuk banyak request yang gagal bersamaan) ─────────────

let refreshing: Promise<boolean> | null = null;

export function refreshAccessToken(): Promise<boolean> {
  refreshing ??= fetch(`${API_URL}/auth/refresh`, { method: "POST", credentials: "include" })
    .then(async (res) => {
      if (!res.ok) return false;
      const body = (await res.json()) as { accessToken?: string | null };
      if (!body.accessToken) return false;
      accessToken = body.accessToken;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// ───────────── Request ─────────────

type Query = Record<string, string | number | boolean | null | undefined>;

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  query?: Query;
  /** Kembalikan Response mentah (untuk unduhan file). */
  raw?: boolean;
};

function buildUrl(path: string, query?: Query) {
  const url = new URL(`${API_URL}${path}`);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  return url.toString();
}

async function send(path: string, opts: RequestOptions) {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(buildUrl(path, opts.query), {
    method: opts.method ?? "GET",
    headers,
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    credentials: "include",
  });
}

async function toError(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as { code?: string; message?: string; details?: unknown };
    return new ApiError(res.status, body.code ?? "ERROR", body.message ?? "Terjadi kesalahan.", body.details);
  } catch {
    return new ApiError(res.status, "ERROR", res.status >= 500 ? "Server sedang bermasalah." : "Terjadi kesalahan.");
  }
}

export async function api<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await send(path, opts);
    // Token kedaluwarsa → perpanjang sekali lalu ulangi (bukan untuk endpoint auth itu sendiri).
    if (res.status === 401 && accessToken && !path.startsWith("/auth/")) {
      if (await refreshAccessToken()) res = await send(path, opts);
      else {
        accessToken = null;
        expiredListeners.forEach((fn) => fn());
      }
    }
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Tidak dapat terhubung ke server. Periksa koneksi Anda.");
  }

  if (!res.ok) {
    const err = await toError(res);
    if (err.status === 409) conflictListeners.forEach((fn) => fn());
    throw err;
  }
  if (opts.raw) return res as T;
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Unduh file dari API lalu simpan lewat browser. */
export async function downloadFile(path: string, fallbackName: string) {
  const res = await api<Response>(path, { raw: true });
  const disposition = res.headers.get("content-disposition") ?? "";
  const name = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Ambil gambar privat (butuh token) sebagai object URL untuk <img>. */
export async function fetchImageUrl(path: string): Promise<string> {
  const res = await api<Response>(path, { raw: true });
  return URL.createObjectURL(await res.blob());
}
