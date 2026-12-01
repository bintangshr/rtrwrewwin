import { fileDownloadResponse, safeFileName } from "@/lib/upload";
import type { FileOut } from "./letter.service";

const EXT: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

/** Kirim berkas surat/lampiran sebagai unduhan privat (tidak di-cache). */
export function letterFileResponse(file: FileOut) {
  return fileDownloadResponse(file.buffer, safeFileName(file.name, "surat", EXT[file.type] ?? ""), file.type);
}
