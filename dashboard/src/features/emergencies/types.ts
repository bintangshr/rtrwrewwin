import type { Tone } from "@/components/ui/Badge";

export type EmergencyStatus = "ACTIVE" | "HANDLING" | "CANCELLED" | "RESOLVED";
export type EmergencyCategory = "HEALTH" | "FIRE" | "THEFT" | "OTHER";

export type Emergency = {
  id: string;
  category: EmergencyCategory;
  categoryLabel: string;
  message: string | null;
  status: EmergencyStatus;
  /** WARGA: alamat dari data KK. STAFF: pengurus pengirim (jabatan di `title`, lokasi di `location`). */
  sender: { type: "WARGA" | "STAFF"; name: string; title: string | null; rt: string; rtId: string | null; houseNo: string | null; street: string | null; phone: string | null };
  location: string | null;
  mine: boolean;
  canCancel: boolean;
  createdAt: string;
  closedAt: string | null;
  closedBy: string | null;
  closeNote: string | null;
  /** Yang menekan "Saya tangani" (No. HP hanya untuk satpam). */
  handledBy: { name: string; title: string; phone: string | null } | null;
  handledAt: string | null;
  canHandle: boolean;
  canResolve: boolean;
};

export type EmergencyList = { data: Emergency[]; meta: { page: number; pageSize: number; total: number; active: number } };

export const STATUS_LABEL: Record<EmergencyStatus, string> = {
  ACTIVE: "Aktif",
  HANDLING: "Sedang ditangani",
  RESOLVED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export const STATUS_TONE: Record<EmergencyStatus, Tone> = {
  ACTIVE: "hot",
  HANDLING: "warm",
  RESOLVED: "done",
  CANCELLED: "out",
};

export const senderAddress = (s: Emergency["sender"]) => [s.houseNo && `No. ${s.houseNo}`, s.street].filter(Boolean).join(", ");

/** Tempat kejadian: lokasi tulisan pengurus, atau alamat KK warga pengirim. */
export const emergencyPlace = (e: Pick<Emergency, "location" | "sender">) => (e.location ? `Lokasi: ${e.location}` : senderAddress(e.sender));

/** "Budi" atau "Budi · Ketua RT 01". */
export const senderName = (s: Emergency["sender"]) => (s.title ? `${s.name} · ${s.title}` : s.name);
