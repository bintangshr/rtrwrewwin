// Format tampilan Bahasa Indonesia: "3 Okt 2026", "Rp 50.000".

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

// Selalu WIB (data RW 08), bukan zona waktu komputer pengurus.
const wibParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function wib(iso: string) {
  const parts = Object.fromEntries(wibParts.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return {
    y: Number(parts.year),
    m: Number(parts.month),
    d: Number(parts.day),
    hh: parts.hour,
    mm: parts.minute,
  };
}

export const formatDate = (iso: string | null | undefined) => {
  if (!iso) return "–";
  const t = wib(iso);
  return `${t.d} ${SHORT_MONTHS[t.m - 1]} ${t.y}`;
};

/** Untuk tanggal tanpa jam (YYYY-MM-DD): dibaca apa adanya tanpa geser zona waktu. */
export const formatDateOnly = (ymd: string | null | undefined) => {
  if (!ymd) return "–";
  const [y, m, d] = ymd.split("-").map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
};

export const formatDateTime = (iso: string | null | undefined) => {
  if (!iso) return "–";
  const t = wib(iso);
  return `${t.d} ${SHORT_MONTHS[t.m - 1]} ${t.y}, ${t.hh}.${t.mm}`;
};

export const rupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

export const POSITION_LABEL = { KETUA: "Ketua", SEKRETARIS: "Sekretaris", BENDAHARA: "Bendahara", STAF: "Staf", KEAMANAN: "PIC Keamanan" } as const;

export const RELATION_LABEL = {
  SPOUSE: "Istri/Suami",
  CHILD: "Anak",
  PARENT: "Orang tua",
  IN_LAW: "Mertua",
  SIBLING: "Saudara kandung",
  GRANDCHILD: "Cucu",
  NEPHEW: "Keponakan",
  RELATIVE: "Kerabat",
  OTHER: "Lainnya",
} as const;

export const FLOW_LABEL = { RT_RW: "RT → RW", RW_ONLY: "RW saja", RT_ONLY: "RT saja" } as const;

/** Jabatan akun RW: Ketua RW / admin tanpa jabatan = akses penuh; Sekretaris, Bendahara & PIC Keamanan RW dibatasi tugasnya. */
export function rwLevel(me: { role: string; position: keyof typeof POSITION_LABEL | null }): "FULL" | "SEKRETARIS" | "BENDAHARA" | "KEAMANAN" | null {
  if (me.role !== "RW_ADMIN") return null;
  return me.position === "SEKRETARIS" || me.position === "BENDAHARA" || me.position === "KEAMANAN" ? me.position : "FULL";
}

/** Kelola akun satpam & jadwal jaga: Ketua RW / admin penuh atau PIC Keamanan RW. */
export const isSecurityManager = (me: { role: string; position: keyof typeof POSITION_LABEL | null }) => {
  const level = rwLevel(me);
  return level === "FULL" || level === "KEAMANAN";
};
export const isRwFull = (me: { role: string; position: keyof typeof POSITION_LABEL | null }) => rwLevel(me) === "FULL";

/** Label jabatan akun RW untuk daftar akun. */
export const rwPositionLabel = (position: keyof typeof POSITION_LABEL | null) =>
  position === "KETUA"
    ? "Ketua RW"
    : position === "SEKRETARIS"
      ? "Sekretaris RW"
      : position === "BENDAHARA"
        ? "Bendahara RW"
        : position === "KEAMANAN"
          ? "PIC Keamanan RW"
          : "Admin (akses penuh)";

/** "Ketua RW · Admin", "Sekretaris RW", "Sekretaris RT 01", "Wakil Ketua RT 01" (staf memakai nama jabatannya). */
export function roleLabel(me: { role: string; position: keyof typeof POSITION_LABEL | null; title?: string | null; rt: { code: string } | null }) {
  const pos = me.position === "STAF" && me.title ? me.title : me.position ? POSITION_LABEL[me.position] : "Pengurus";
  if (me.role === "SECURITY") return "Satpam";
  if (me.role === "RW_ADMIN") return isRwFull(me) ? `${me.position ? pos : "Admin"} RW · Admin` : `${pos} RW`;
  return `${pos} ${me.rt?.code ?? "RT"}`;
}

/** Ringkas user-agent untuk daftar sesi: "Chrome · Windows". */
export function describeDevice(ua: string | null) {
  if (!ua) return "Perangkat tidak dikenal";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : /PostmanRuntime/.test(ua)
            ? "Postman"
            : "Browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} · ${os}` : browser;
}
