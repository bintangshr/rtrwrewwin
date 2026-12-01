import type { ComplaintCategory, ComplaintDetail, ComplaintStatus } from "@/lib/types";
import type { Tone } from "@/components/ui/Badge";

/** Selaras dengan label status di aplikasi warga (NEW = Terkirim). */
export const STATUS_LABEL: Record<ComplaintStatus, string> = {
  NEW: "Terkirim",
  IN_PROGRESS: "Diproses",
  DONE: "Selesai",
  REJECTED: "Ditolak",
};

export const TYPE_LABEL: Record<"CRITIQUE" | "SUGGESTION" | "REPORT", string> = {
  CRITIQUE: "Kritik",
  SUGGESTION: "Saran",
  REPORT: "Laporan",
};

export const STATUS_TONE: Record<ComplaintStatus, Tone> = {
  NEW: "hot",
  IN_PROGRESS: "warm",
  DONE: "done",
  REJECTED: "out",
};

export const CATEGORY_LABEL: Record<ComplaintCategory, string> = {
  ENVIRONMENT: "Lingkungan",
  CLEANLINESS: "Kebersihan",
  INFRASTRUCTURE: "Infrastruktur",
  SERVICE: "Pelayanan",
  FACILITY: "Fasilitas umum",
  SECURITY: "Keamanan",
  OTHER: "Lainnya",
};

export const EVENT_LABEL: Record<ComplaintDetail["events"][number]["action"], string> = {
  SUBMIT: "Dilaporkan warga",
  PROCESS: "Mulai diproses",
  RESOLVE: "Ditandai selesai",
  REJECT: "Ditolak",
};
