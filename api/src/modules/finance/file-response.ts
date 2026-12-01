import { privateImageResponse } from "@/lib/image";
import { fileDownloadResponse, safeFileName } from "@/lib/upload";

/** Bukti pembayaran/transaksi: gambar ditampilkan langsung, PDF diunduh. Selalu privat & tidak di-cache. */
export function proofResponse(file: { buffer: Buffer; type: string; name: string }) {
  if (file.type === "image/jpeg" || file.type === "image/png") return privateImageResponse(file.buffer, file.type);
  return fileDownloadResponse(file.buffer, safeFileName(file.name, "bukti", ".pdf"), "application/pdf");
}

export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
