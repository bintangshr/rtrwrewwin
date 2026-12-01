import type { NextRequest } from "next/server";
import { ApiError, assertContentLength, errors } from "./errors";

export type UploadedFile = { buffer: Buffer; name: string; size: number };

/**
 * Baca multipart/form-data: satu file (field `file`) + isian teks lainnya.
 * Ukuran dicek dari header sebelum body dibaca agar request raksasa langsung ditolak.
 */
export async function readMultipart(
  req: NextRequest,
  opts: { maxBytes: number; fileRequired?: boolean },
): Promise<{ file: UploadedFile | null; fields: Record<string, string> }> {
  if (!req.headers.get("content-type")?.startsWith("multipart/form-data")) {
    throw errors.badRequest("Kirim sebagai multipart/form-data dengan field 'file'.");
  }
  const tooLarge = () =>
    new ApiError(422, "FILE_TOO_LARGE", `Ukuran file maksimal ${Math.round(opts.maxBytes / (1024 * 1024))} MB.`);
  // Tolak body tanpa Content-Length, lalu cek batas (dengan sedikit kelonggaran untuk overhead multipart).
  assertContentLength(req, opts.maxBytes + 64 * 1024);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw errors.badRequest("Form upload tidak valid.");
  }

  const fields: Record<string, string> = {};
  let file: UploadedFile | null = null;
  for (const [key, value] of form.entries()) {
    if (value instanceof File) {
      if (key !== "file") continue;
      if (value.size > opts.maxBytes) throw tooLarge();
      file = { buffer: Buffer.from(await value.arrayBuffer()), name: value.name, size: value.size };
    } else {
      fields[key] = value;
    }
  }
  if (opts.fileRequired !== false && !file) throw errors.badRequest("Field 'file' wajib diisi.");
  return { file, fields };
}

/** Baca multipart dengan beberapa file (field `files`) + isian teks. */
export async function readMultipartFiles(
  req: NextRequest,
  opts: { maxFiles: number; maxBytesPerFile: number },
): Promise<{ files: UploadedFile[]; fields: Record<string, string> }> {
  if (!req.headers.get("content-type")?.startsWith("multipart/form-data")) {
    throw errors.badRequest("Kirim sebagai multipart/form-data.");
  }
  const limit = opts.maxFiles * opts.maxBytesPerFile + 256 * 1024;
  if (req.headers.get("content-length") === null) throw errors.lengthRequired();
  if (Number(req.headers.get("content-length") ?? 0) > limit) {
    throw new ApiError(422, "FILE_TOO_LARGE", `Total lampiran terlalu besar (maks. ${opts.maxFiles} file × ${Math.round(opts.maxBytesPerFile / (1024 * 1024))} MB).`);
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw errors.badRequest("Form upload tidak valid.");
  }
  const fields: Record<string, string> = {};
  const files: UploadedFile[] = [];
  for (const [key, value] of form.entries()) {
    if (value instanceof File) {
      if (key !== "files" || value.size === 0) continue;
      if (files.length >= opts.maxFiles) throw new ApiError(422, "TOO_MANY_FILES", `Maksimal ${opts.maxFiles} lampiran.`);
      if (value.size > opts.maxBytesPerFile) {
        throw new ApiError(422, "FILE_TOO_LARGE", `Ukuran tiap lampiran maksimal ${Math.round(opts.maxBytesPerFile / (1024 * 1024))} MB.`);
      }
      files.push({ buffer: Buffer.from(await value.arrayBuffer()), name: value.name, size: value.size });
    } else {
      fields[key] = value;
    }
  }
  return { files, fields };
}

/** Nama file aman untuk ditampilkan & dipakai di header unduhan. */
export function safeFileName(name: string, fallback: string, ext: string): string {
  const base = name
    .replace(/[\\/]/g, "-")
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[^\w\s.-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return `${base || fallback}${ext}`;
}

/** Response unduhan file biner (attachment, tidak di-cache). */
export function fileDownloadResponse(buffer: Buffer, fileName: string, contentType: string) {
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
