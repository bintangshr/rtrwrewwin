import {
  Cctv,
  FileText,
  House,
  Landmark,
  Map,
  Megaphone,
  MessageSquareWarning,
  Network,
  PenLine,
  Settings,
  Shield,
  ShieldCheck,
  Siren,
  Bell,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { FEATURES } from "@/lib/features";
import { isRwFull } from "@/lib/format";
import type { Me, ModuleKey, SettingsSection } from "@/lib/types";

/** `module: null` = untuk semua pengurus (server tidak mengirimnya di `me.modules`). */
export type NavItem = {
  module: ModuleKey | null;
  to: string;
  label: string;
  short: string;
  icon: LucideIcon;
  demo?: boolean;
  /** Grup sidebar Stitch (desktop). */
  group?: "utama" | "keuangan" | "kamtibmas" | "warga" | "pengaturan";
};

export const NAV: NavItem[] = [
  { module: "dashboard", to: "/", label: "Overview Dashboard", short: "Overview", icon: House, group: "utama" },
  { module: "letters", to: "/surat", label: "Approval Surat", short: "Surat", icon: PenLine, group: "utama" },
  { module: "templates", to: "/template", label: "Template Surat", short: "Template", icon: FileText, group: "utama" },
  { module: "finance", to: "/keuangan", label: "Rekap Billing", short: "Keuangan", icon: Wallet, group: "keuangan" },
  { module: "cctv", to: "/cctv", label: "Pusat Komando CCTV", short: "CCTV", icon: Cctv, demo: !FEATURES.cctv, group: "kamtibmas" },
  { module: "emergencies", to: "/darurat", label: "Insiden & Darurat SOS", short: "Darurat", icon: Siren, group: "kamtibmas" },
  { module: "security", to: "/keamanan", label: "Satpam & Jadwal Jaga", short: "Satpam", icon: ShieldCheck, group: "kamtibmas" },
  { module: "complaints", to: "/pengaduan", label: "Moderasi Laporan", short: "Pengaduan", icon: MessageSquareWarning, group: "warga" },
  { module: "announcements", to: "/pengumuman", label: "Warta & Edaran", short: "Pengumuman", icon: Megaphone, group: "warga" },
  { module: "households", to: "/warga", label: "Master Data Warga", short: "Warga", icon: Users, group: "warga" },
  { module: "rt_admins", to: "/admin-rt", label: "Kelola Admin RT", short: "Admin RT", icon: UserCog, group: "pengaturan" },
  { module: null, to: "/tata-kelola", label: "Matriks Peran (RBAC)", short: "RBAC", icon: Network, group: "pengaturan" },
  { module: "settings", to: "/setting", label: "Pengaturan & Akses", short: "Pengaturan", icon: Settings, group: "pengaturan" },
];

export const NAV_GROUPS: { id: NonNullable<NavItem["group"]>; label: string }[] = [
  { id: "utama", label: "Utama" },
  { id: "keuangan", label: "Keuangan" },
  { id: "kamtibmas", label: "Kamtibmas" },
  { id: "warga", label: "Warga & Komunikasi" },
  { id: "pengaturan", label: "Pengaturan" },
];

export type SettingsItem = {
  key: SettingsSection | "rw-admins";
  to: string;
  label: string;
  icon: LucideIcon;
  demo?: boolean;
};

export const SETTINGS_NAV: SettingsItem[] = [
  { key: "profile", to: "/setting/profil", label: "Profil RW", icon: Landmark },
  { key: "region", to: "/setting/wilayah", label: "Wilayah & RT", icon: Map },
  { key: "signature", to: "/setting/tanda-tangan", label: "Tanda tangan", icon: PenLine },
  { key: "notifications", to: "/setting/notifikasi", label: "Notifikasi", icon: Bell },
  { key: "cctv", to: "/setting/cctv", label: "Integrasi CCTV", icon: Cctv, demo: !FEATURES.cctv },
  { key: "account", to: "/setting/akun", label: "Akun & keamanan", icon: Shield },
  { key: "rw-admins", to: "/setting/admin-rw", label: "Akun Admin RW", icon: UsersRound },
];

export const visibleNav = (me: Me) =>
  NAV.filter(
    (n) =>
      (n.module === "cctv" ? FEATURES.cctv : true) &&
      (n.module === null || n.module === "cctv" || me.modules.includes(n.module)),
  ).map((n) =>
    me.role !== "RT_ADMIN"
      ? n
      : n.module === "rt_admins"
        ? { ...n, label: "Pengurus RT", short: "Pengurus" }
        : n.module === "finance"
          ? { ...n, label: "Tagihan dari RW", short: "Tagihan RW" }
          : n,
  );

export const visibleSettings = (me: Me) =>
  SETTINGS_NAV.filter((s) => (s.key === "cctv" ? FEATURES.cctv : true) && (s.key === "rw-admins" ? isRwFull(me) : me.settingsSections.includes(s.key)));
