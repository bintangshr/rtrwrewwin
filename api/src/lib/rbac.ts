import type { Position, Role } from "@prisma/client";
import { ApiError, errors } from "./errors";

// Izin granular pengurus RT per jabatan; matriksnya diatur Admin RW per RT.
export const PERMISSION_KEYS = [
  "letter.sign_rt",
  "billing.pay_rt",
  "complaint.handle",
  "cctv.view_rt",
  "announcement.send_rt",
] as const;
export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  "letter.sign_rt": "TTD surat",
  "billing.pay_rt": "Bayar tagihan RW",
  "complaint.handle": "Tanggapi pengaduan",
  "cctv.view_rt": "Lihat CCTV wilayahnya",
  "announcement.send_rt": "Kirim pengumuman RT",
};

/**
 * Nilai default izin per jabatan saat RT dibuat. Izin efektif selalu dibatasi "batas izin" dari Admin RW:
 *  • Ketua RT: semua izin yang diizinkan batas RW.
 *  • Sekretaris & Bendahara: matriks jabatan (diatur Ketua RT) ∩ batas RW.
 *  • Staf: izin per akun (diatur Ketua RT) ∩ batas RW.
 */
export const DEFAULT_PERMISSIONS: Record<Position, PermissionKey[]> = {
  KETUA: ["letter.sign_rt", "billing.pay_rt", "complaint.handle", "cctv.view_rt", "announcement.send_rt"],
  SEKRETARIS: ["letter.sign_rt", "complaint.handle", "cctv.view_rt", "announcement.send_rt"],
  BENDAHARA: ["billing.pay_rt", "cctv.view_rt"],
  STAF: [],
  KEAMANAN: [],
};

/** Jabatan yang izinnya diatur lewat matriks per RT. */
export const MATRIX_POSITIONS = ["SEKRETARIS", "BENDAHARA"] as const;

export type AuthUser = {
  id: string;
  sessionId: string;
  name: string;
  role: Role;
  rtId: string | null;
  position: Position | null;
  /** Nama jabatan untuk STAF (mis. "Wakil Ketua"). */
  title: string | null;
  permissions: Set<PermissionKey>;
  mustChangePassword: boolean;
  /** KK milik pengurus ini bila ia juga warga (diisi Ketua RW). */
  householdId: string | null;
};

/** Pengurus tidak boleh memproses pengajuan dari keluarganya sendiri (surat, pengaduan, pendaftaran). */
export function assertNotOwnHousehold(user: Pick<AuthUser, "householdId">, householdId: string | null | undefined) {
  if (user.householdId && householdId && user.householdId === householdId) {
    throw new ApiError(403, "CONFLICT_OF_INTEREST", "Pengajuan dari keluarga Anda sendiri harus diproses pengurus lain.");
  }
}

// ───────────── Modul / menu ─────────────

export const MODULES = [
  "dashboard",
  "cctv",
  "complaints",
  "letters",
  "templates",
  "finance",
  "households",
  "announcements",
  "rt_admins",
  "settings",
  "emergencies",
  "security",
] as const;
export type ModuleKey = (typeof MODULES)[number];

// ───────────── Pengurus RW per jabatan ─────────────

/**
 * Tingkat akses akun RW (kolom position):
 *  • FULL — Ketua RW atau admin tanpa jabatan: semua menu.
 *  • SEKRETARIS — Sekretaris RW: surat (periksa kelengkapan & sahkan a.n. Ketua RW), pengumuman RW,
 *    data warga semua RT (lihat saja, tanpa NIK lengkap & foto KTP).
 *  • BENDAHARA — Bendahara / Admin keuangan RW: keuangan & billing RT → RW.
 *  • KEAMANAN — PIC Keamanan RW: akun satpam, jadwal jaga, dan darurat.
 */
export type RwLevel = "FULL" | "SEKRETARIS" | "BENDAHARA" | "KEAMANAN";

export function rwLevel(user: Pick<AuthUser, "role" | "position">): RwLevel | null {
  if (user.role !== "RW_ADMIN") return null;
  if (user.position === "SEKRETARIS") return "SEKRETARIS";
  if (user.position === "BENDAHARA") return "BENDAHARA";
  if (user.position === "KEAMANAN") return "KEAMANAN";
  return "FULL";
}

export const isRwFull = (user: Pick<AuthUser, "role" | "position">) => rwLevel(user) === "FULL";

const RW_MODULES: Record<Exclude<RwLevel, "FULL">, ModuleKey[]> = {
  SEKRETARIS: ["dashboard", "letters", "households", "announcements", "settings", "emergencies"],
  BENDAHARA: ["dashboard", "finance", "settings", "emergencies"],
  KEAMANAN: ["security", "settings", "emergencies"],
};

/** Grup endpoint → modul. Akun RW yang dibatasi jabatannya hanya bisa memanggil endpoint modulnya. */
const ROUTE_MODULES: Record<string, ModuleKey> = {
  households: "households",
  letters: "letters",
  "letter-templates": "templates",
  complaints: "complaints",
  announcements: "announcements",
  finance: "finance",
  "rt-admins": "rt_admins",
  emergencies: "emergencies",
  security: "security",
};

/** Endpoint yang boleh dipanggil satpam: hanya darurat & jadwal jaganya (selain profil/akun sendiri). */
const SECURITY_GROUPS = new Set(["emergencies", "security"]);

/**
 * Batasi Sekretaris / Bendahara / PIC Keamanan RW pada endpoint modulnya (ditolak bila bukan tugasnya),
 * dan satpam pada endpoint darurat & jadwal jaga. Satpam tidak punya RT, jadi tanpa batas ini
 * filter per RT (rtScope) akan membuka data semua RT.
 * Selalu boleh: profil & akun sendiri (/me, /auth) dan daftar RT (GET /rts) untuk filter.
 */
export function assertRwRouteAccess(user: AuthUser, method: string, pathname: string) {
  const level = rwLevel(user);
  const guard = user.role === "SECURITY";
  if (level !== "SEKRETARIS" && level !== "BENDAHARA" && level !== "KEAMANAN" && !guard) return;
  const path = pathname.replace(/\/+$/, "");
  const group = path.replace(/^\/api\/v1\//, "").split("/")[0];
  if (group === "me" || group === "auth") return;
  if (group === "rts" && method === "GET" && path.endsWith("/rts")) return;
  // Logo RW ditampilkan di header dashboard semua pengurus.
  if (group === "settings" && method === "GET" && path.endsWith("/settings/profile/logo")) return;
  if (guard) {
    if (SECURITY_GROUPS.has(group)) return;
    throw errors.forbidden("Akun satpam hanya untuk darurat dan jadwal jaga.");
  }
  const module = ROUTE_MODULES[group];
  if (module && level && level !== "FULL" && RW_MODULES[level].includes(module)) return;
  throw errors.forbidden("Menu ini tidak termasuk tugas jabatan Anda.");
}

/** Kelola akun satpam & jadwal jaga: Ketua RW / admin penuh atau PIC Keamanan RW. */
export const isSecurityManager = (user: Pick<AuthUser, "role" | "position">) => {
  const level = rwLevel(user);
  return level === "FULL" || level === "KEAMANAN";
};

export function requireSecurityManager(user: AuthUser) {
  if (!isSecurityManager(user)) throw errors.forbidden("Hanya Ketua RW atau PIC Keamanan RW yang dapat mengatur satpam dan jadwal jaga.");
}

/** Pengaturan RW (profil RW, akun Admin RW, template surat, format nomor & cap): Ketua RW / admin penuh. */
export function requireRwFull(user: AuthUser) {
  if (!isRwFull(user)) throw errors.forbidden("Hanya Ketua RW yang dapat mengubah pengaturan ini.");
}

/**
 * Menu yang tampil untuk pengguna. Menu tanpa izin disembunyikan, bukan dikunci.
 * Admin RW: menu sesuai jabatan (lihat RwLevel); Ketua RW semua menu.
 * Admin RT: Ringkasan, Data Warga, Pengumuman, Setting selalu tampil; Pengurus RT untuk Ketua; Keuangan = tagihan dari RW (izin bayar); sisanya sesuai izin.
 */
export function modulesFor(user: AuthUser): ModuleKey[] {
  if (user.role === "SECURITY") return ["emergencies"];
  const level = rwLevel(user);
  if (level === "FULL") return [...MODULES];
  if (level) return MODULES.filter((m) => RW_MODULES[level].includes(m));

  const byPermission: Partial<Record<ModuleKey, PermissionKey>> = {
    cctv: "cctv.view_rt",
    complaints: "complaint.handle",
    letters: "letter.sign_rt",
    finance: "billing.pay_rt",
  };
  return MODULES.filter((m) => {
    if (m === "templates" || m === "security") return false;
    // Ketua RT mengelola pengurus RT-nya sendiri (Sekretaris, Bendahara, Staf).
    if (m === "rt_admins") return user.position === "KETUA";
    const needed = byPermission[m];
    return needed ? user.permissions.has(needed) : true;
  });
}

// Sub-menu Setting.
export const SETTINGS_SECTIONS = {
  profile: ["RW_ADMIN"],
  region: ["RW_ADMIN"],
  signature: ["RW_ADMIN", "RT_ADMIN"],
  notifications: ["RW_ADMIN", "RT_ADMIN"],
  cctv: ["RW_ADMIN"],
  account: ["RW_ADMIN", "RT_ADMIN"],
} as const satisfies Record<string, readonly Role[]>;
export type SettingsSection = keyof typeof SETTINGS_SECTIONS;

/** Sub-menu Setting per jabatan RW yang dibatasi (Ketua RW: semua sub-menu RW). */
const RW_SETTINGS: Record<Exclude<RwLevel, "FULL">, SettingsSection[]> = {
  SEKRETARIS: ["signature", "notifications", "account"],
  BENDAHARA: ["notifications", "account"],
  KEAMANAN: ["notifications", "account"],
};

export function settingsSectionsFor(user: AuthUser): SettingsSection[] {
  const level = rwLevel(user);
  return (Object.keys(SETTINGS_SECTIONS) as SettingsSection[]).filter(
    (s) => (SETTINGS_SECTIONS[s] as readonly Role[]).includes(user.role) && (!level || level === "FULL" || RW_SETTINGS[level].includes(s)),
  );
}

// ───────────── Guard ─────────────

export function requireRole(user: AuthUser, ...roles: Role[]) {
  if (!roles.includes(user.role)) throw errors.forbidden();
}

/** Khusus Admin RT: wajib punya izin jabatan tertentu. */
export function requirePermission(user: AuthUser, key: PermissionKey) {
  if (user.role !== "RT_ADMIN" || !user.permissions.has(key)) throw errors.forbidden();
}

/**
 * Menambah/mengubah/memindahkan data warga: Ketua RW (semua RT), atau Ketua & Sekretaris RT (RT-nya sendiri).
 * Sekretaris RW, Bendahara, dan staf hanya melihat.
 */
export function requireHouseholdManager(user: AuthUser) {
  if (isRwFull(user)) return; // RW memegang data NIK warga seluruh RT
  if (user.role === "RW_ADMIN") throw errors.forbidden("Data warga hanya dapat diubah Ketua RW atau Ketua/Sekretaris RT.");
  if (user.role !== "RT_ADMIN" || (user.position !== "KETUA" && user.position !== "SEKRETARIS")) {
    throw errors.forbidden("Hanya Admin RW, Ketua, atau Sekretaris RT yang dapat mengelola data warga.");
  }
}

/** Melihat NIK/No. KK lengkap & foto KTP: Ketua RW, atau Ketua/Sekretaris RT. Setiap akses dicatat di audit log. */
export function isIdentityViewer(user: AuthUser) {
  if (isRwFull(user)) return true;
  if (user.role === "RW_ADMIN") return false;
  return user.role === "RT_ADMIN" && (user.position === "KETUA" || user.position === "SEKRETARIS");
}

export function requireIdentityViewer(user: AuthUser) {
  if (isIdentityViewer(user)) return;
  throw errors.forbidden("NIK lengkap dan foto KTP hanya dapat dilihat Ketua RW atau Ketua/Sekretaris RT.");
}

/**
 * Mengelola pengurus satu RT: Admin RW (semua RT) atau Ketua RT (RT-nya sendiri).
 * Ketua RT tidak bisa mengubah jabatan/akun Ketua — itu wewenang Admin RW.
 */
export function assertCanManageRtTeam(user: AuthUser, rtId: string | null | undefined, targetPosition?: Position | null) {
  if (isRwFull(user)) return;
  if (user.role === "RW_ADMIN") throw errors.forbidden("Pengurus RT hanya dapat diatur Ketua RW.");
  if (user.role !== "RT_ADMIN" || user.position !== "KETUA") {
    throw errors.forbidden("Hanya Ketua RT atau Admin RW yang dapat mengelola pengurus RT.");
  }
  if (!rtId || rtId !== user.rtId) throw errors.forbiddenScope();
  if (targetPosition === "KETUA") throw errors.forbidden("Akun Ketua RT hanya dapat diubah oleh Admin RW.");
}

/** Admin RT hanya boleh menyentuh data RT-nya sendiri. */
export function assertRtScope(user: AuthUser, rtId: string | null | undefined) {
  if (user.role === "RT_ADMIN" && rtId !== user.rtId) throw errors.forbiddenScope();
}

/** Filter Prisma `where` untuk membatasi data per RT. Admin RW tidak dibatasi. */
export function rtScope(user: AuthUser): { rtId?: string } {
  if (user.role !== "RT_ADMIN") return {};
  if (!user.rtId) throw errors.forbidden("Akun pengurus RT tidak terhubung ke RT.");
  return { rtId: user.rtId };
}
