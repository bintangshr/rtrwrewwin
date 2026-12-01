import type { StaffNotification, StaffNotificationType } from "@/lib/types";

/** Label singkat untuk chip tipe di Overview / topbar. */
export const STAFF_NOTIF_LABEL: Record<StaffNotificationType, string> = {
  EMERGENCY_NEW: "Darurat",
  LETTER_WAITING: "Surat",
  COMPLAINT_NEW: "Pengaduan",
  DEPOSIT_SUBMITTED: "Keuangan",
  REGISTRATION_NEW: "Pendaftaran",
  PASSWORD_RESET_REQUEST: "Reset password",
};

export function staffNotifLabel(type: string) {
  return STAFF_NOTIF_LABEL[type as StaffNotificationType] ?? "Notifikasi";
}

/**
 * Rute dashboard untuk notifikasi pengurus (selaras mobile staff).
 * `refId` = id surat / pengaduan / darurat / KK / setoran sesuai tipe.
 */
export function staffNotificationPath(n: Pick<StaffNotification, "type" | "refId">): string {
  const id = n.refId?.trim() || null;
  switch (n.type) {
    case "LETTER_WAITING":
      return id ? `/surat/${id}` : "/surat";
    case "COMPLAINT_NEW":
      return id ? `/pengaduan?id=${encodeURIComponent(id)}` : "/pengaduan";
    case "EMERGENCY_NEW":
      return "/darurat";
    case "DEPOSIT_SUBMITTED":
      return "/keuangan?tab=verifikasi";
    case "REGISTRATION_NEW":
    case "PASSWORD_RESET_REQUEST":
      return id ? `/warga/${id}` : "/warga";
    default:
      return "/";
  }
}
