import type { StaffAccount } from "@/lib/types";

export type Guard = Omit<StaffAccount, "email" | "position" | "twoFaEnabled"> & { mustChangePassword: boolean };

export type Shift = {
  id: string;
  guard: { id: string; name: string; phone: string; active: boolean };
  startsAt: string;
  endsAt: string;
  allRts: boolean;
  rts: { id: string; code: string }[];
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CopyWeekResult = { created: number; skipped: { guard: string; shift: string; reason: string }[]; data: Shift[] };

// ───────────── Waktu WIB (jadwal selalu dibaca dalam WIB, bukan zona komputer) ─────────────

const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const WIB_MS = 7 * 3600_000;
const DAY_MS = 24 * 3600_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** Tanggal WIB (YYYY-MM-DD) dari sebuah waktu. */
export function ymdWib(at: string | Date) {
  const d = new Date(new Date(at).getTime() + WIB_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Jam WIB "22.00". */
export function hmWib(at: string | Date) {
  const d = new Date(new Date(at).getTime() + WIB_MS);
  return `${pad(d.getUTCHours())}.${pad(d.getUTCMinutes())}`;
}

/** Nilai untuk <input type="time"> ("22:00"). */
export const timeInputWib = (at: string | Date) => hmWib(at).replace(".", ":");

const utcOf = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
const fromUtc = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

export const addDays = (ymd: string, n: number) => fromUtc(utcOf(ymd) + n * DAY_MS);

/** Senin pada minggu tanggal ini. */
export function weekStart(ymd: string) {
  const dow = new Date(utcOf(ymd)).getUTCDay(); // 0 = Minggu
  return addDays(ymd, dow === 0 ? -6 : 1 - dow);
}

/** Waktu ISO dengan zona WIB: "2026-10-21T22:00:00+07:00". */
export const isoWib = (ymd: string, hm = "00:00") => `${ymd}T${hm}:00+07:00`;

/** "Sen 21 Okt" */
export function dayLabel(ymd: string) {
  const d = new Date(utcOf(ymd));
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "20–26 Okt 2026" / "27 Okt – 2 Nov 2026" */
export function weekLabel(start: string) {
  const end = addDays(start, 6);
  const [sd, sm] = [Number(start.slice(8, 10)), Number(start.slice(5, 7))];
  const [ed, em, ey] = [Number(end.slice(8, 10)), Number(end.slice(5, 7)), end.slice(0, 4)];
  return sm === em ? `${sd}–${ed} ${MONTHS[em - 1]} ${ey}` : `${sd} ${MONTHS[sm - 1]} – ${ed} ${MONTHS[em - 1]} ${ey}`;
}

/** "22.00–06.00 (+1)" — tanda (+1) bila selesai keesokan harinya. */
export function timeRange(s: Pick<Shift, "startsAt" | "endsAt">) {
  const days = Math.round((utcOf(ymdWib(s.endsAt)) - utcOf(ymdWib(s.startsAt))) / DAY_MS);
  return `${hmWib(s.startsAt)}–${hmWib(s.endsAt)}${days > 0 ? ` (+${days})` : ""}`;
}

export const areaLabel = (s: Pick<Shift, "allRts" | "rts">) => (s.allRts ? "Semua RT" : s.rts.map((r) => r.code).join(", "));

export const isOnDuty = (s: Pick<Shift, "startsAt" | "endsAt">, now = Date.now()) => new Date(s.startsAt).getTime() <= now && now < new Date(s.endsAt).getTime();
export const hasEnded = (s: Pick<Shift, "endsAt">, now = Date.now()) => new Date(s.endsAt).getTime() <= now;
