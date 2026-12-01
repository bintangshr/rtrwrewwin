import type { NextRequest } from "next/server";
import { ApiError, assertContentLength, errors } from "./errors";

// Validasi & pembersihan unggahan gambar (cek tipe MIME & ukuran, hapus metadata EXIF).

export type ImageType = "image/jpeg" | "image/png";

export type ImageRules = { maxBytes: number; types: readonly ImageType[] };

/** Foto dokumen (KTP): JPG/PNG maks. 5 MB. */
export const PHOTO_RULES: ImageRules = { maxBytes: 5 * 1024 * 1024, types: ["image/jpeg", "image/png"] };
/** Logo RW: JPG/PNG maks. 1 MB. */
export const LOGO_RULES: ImageRules = { maxBytes: 1024 * 1024, types: ["image/jpeg", "image/png"] };
/** TTD & cap: PNG (agar latar bisa transparan) maks. 1 MB. */
export const SIGNATURE_RULES: ImageRules = { maxBytes: 1024 * 1024, types: ["image/png"] };

const TYPE_LABEL: Record<ImageType, string> = { "image/jpeg": "JPG", "image/png": "PNG" };

/**
 * Ambil satu file gambar dari multipart/form-data (field `file`).
 * Ukuran dicek dari header sebelum body dibaca agar request raksasa langsung ditolak.
 */
export async function readImageUpload(
  req: NextRequest,
  rules: ImageRules = PHOTO_RULES,
): Promise<{ buffer: Buffer; type: ImageType }> {
  if (!req.headers.get("content-type")?.startsWith("multipart/form-data")) {
    throw errors.badRequest("Kirim sebagai multipart/form-data dengan field 'file'.");
  }
  assertContentLength(req, rules.maxBytes + 64 * 1024);

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    throw errors.badRequest("Form upload tidak valid.");
  }
  if (!(file instanceof File)) throw errors.badRequest("Field 'file' wajib berisi gambar.");
  if (file.size > rules.maxBytes) throw tooLarge(rules);

  return cleanImage(Buffer.from(await file.arrayBuffer()), rules);
}

/** Ambil gambar dari data URL (`data:image/png;base64,...`), mis. hasil kanvas tanda tangan. */
export function readImageDataUrl(dataUrl: string, rules: ImageRules): { buffer: Buffer; type: ImageType } {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw new ApiError(422, "INVALID_IMAGE", "Format gambar harus data URL base64 (data:image/png;base64,...).");
  // Perkiraan ukuran dari panjang base64 sebelum didekode.
  if ((match[2].length * 3) / 4 > rules.maxBytes) throw tooLarge(rules);
  return cleanImage(Buffer.from(match[2], "base64"), rules);
}

/** Tipe ditentukan dari isi file (magic bytes), bukan dari nama/Content-Type kiriman klien. */
export function cleanImage(raw: Buffer, rules: ImageRules): { buffer: Buffer; type: ImageType } {
  if (raw.length > rules.maxBytes) throw tooLarge(rules);
  const type = detectImageType(raw);
  if (!type || !rules.types.includes(type)) {
    const allowed = rules.types.map((t) => TYPE_LABEL[t]).join(" atau ");
    throw new ApiError(422, "INVALID_IMAGE", `File harus berupa gambar ${allowed}.`);
  }
  return { buffer: type === "image/jpeg" ? stripJpegMetadata(raw) : stripPngMetadata(raw), type };
}

const tooLarge = (rules: ImageRules) =>
  new ApiError(422, "FILE_TOO_LARGE", `Ukuran gambar maksimal ${formatBytes(rules.maxBytes)}.`);

const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${n / (1024 * 1024)} MB` : `${Math.round(n / 1024)} KB`);

export function detectImageType(buf: Buffer): ImageType | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(PNG_SIGNATURE)) return "image/png";
  return null;
}

const invalid = () => new ApiError(422, "INVALID_IMAGE", "File gambar rusak atau tidak dikenali.");

/** Buang segmen APP1 (EXIF/XMP, termasuk lokasi GPS), APP13 (IPTC), dan komentar dari JPEG. */
function stripJpegMetadata(buf: Buffer): Buffer {
  const out: Buffer[] = [buf.subarray(0, 2)]; // SOI
  let pos = 2;
  while (pos < buf.length) {
    if (buf[pos] !== 0xff) throw invalid();
    const marker = buf[pos + 1];
    if (marker === 0xff) {
      pos += 1; // byte pengisi
      continue;
    }
    if (marker === 0xda) {
      // SOS: salin sampai EOI, buang byte setelahnya (payload polyglot).
      let i = pos + 2;
      while (i + 1 < buf.length) {
        if (buf[i] === 0xff && buf[i + 1] === 0xd9) {
          out.push(buf.subarray(pos, i + 2));
          return Buffer.concat(out);
        }
        i += 1;
      }
      throw invalid();
    }
    if (marker === 0xd9) {
      out.push(buf.subarray(pos, pos + 2));
      return Buffer.concat(out);
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      out.push(buf.subarray(pos, pos + 2));
      pos += 2;
      continue;
    }
    if (pos + 4 > buf.length) throw invalid();
    const end = pos + 2 + buf.readUInt16BE(pos + 2);
    if (end > buf.length) throw invalid();
    // Whitelist: hanya pertahankan APP0 (JFIF) & APP2 (ICC) serta segmen struktural (DQT/DHT/SOF/…).
    // Semua APPn lain (APP1 EXIF/XMP, APP13 IPTC, APP14 Adobe, dsb.) dan komentar (COM) dibuang.
    const isAppSegment = marker >= 0xe0 && marker <= 0xef;
    const keep = isAppSegment ? marker === 0xe0 || marker === 0xe2 : marker !== 0xfe;
    if (keep) out.push(buf.subarray(pos, end));
    pos = end;
  }
  throw invalid();
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_METADATA_CHUNKS = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);

/** Buang chunk metadata PNG (EXIF, teks, waktu). */
function stripPngMetadata(buf: Buffer): Buffer {
  const out: Buffer[] = [PNG_SIGNATURE];
  let pos = 8;
  while (pos + 12 <= buf.length) {
    const length = buf.readUInt32BE(pos);
    const type = buf.toString("latin1", pos + 4, pos + 8);
    const end = pos + 12 + length;
    if (end > buf.length) throw invalid();
    if (!PNG_METADATA_CHUNKS.has(type)) out.push(buf.subarray(pos, end));
    pos = end;
    if (type === "IEND") return Buffer.concat(out);
  }
  throw invalid();
}

/** Response gambar privat: tidak di-cache, tidak boleh ditebak tipe oleh browser. */
export function privateImageResponse(buffer: Buffer, type: ImageType | string) {
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": type,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
