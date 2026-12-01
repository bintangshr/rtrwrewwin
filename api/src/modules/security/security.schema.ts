import { z } from "zod";
import { nameSchema, paginationSchema, passwordSchema, phoneSchema, usernameSchema } from "@/lib/validation";

// Akun satpam & jadwal jaga. .strict() menolak field tak dikenal (mis. "role") — mencegah mass assignment.

/** Tugas jaga maksimal 24 jam (shift panjang sekalipun). */
export const MAX_SHIFT_HOURS = 24;
/** Rentang daftar jadwal maksimal (kalender bulanan + sedikit). */
const MAX_RANGE_DAYS = 62;
const HOUR_MS = 3600_000;
const DAY_MS = 24 * HOUR_MS;

// ───────────── Akun satpam ─────────────

export const createGuardSchema = z
  .object({
    name: nameSchema,
    phone: phoneSchema,
    /** Opsional: tanpa username, dibuat dari No. HP (satpam masuk pakai No. HP). */
    username: usernameSchema.optional(),
    password: passwordSchema,
  })
  .strict();

export const updateGuardSchema = z
  .object({
    name: nameSchema,
    phone: phoneSchema,
    username: usernameSchema,
    active: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export const listGuardsQuery = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  active: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});

export type CreateGuardInput = z.output<typeof createGuardSchema>;
export type UpdateGuardInput = z.output<typeof updateGuardSchema>;
export type ListGuardsQuery = z.output<typeof listGuardsQuery>;

// ───────────── Jadwal jaga ─────────────

/** Waktu ISO lengkap dengan zona (mis. 2026-10-21T22:00:00+07:00). */
const instant = (label: string) => z.iso.datetime({ offset: true, message: `${label} harus berupa tanggal & jam (ISO 8601).` }).transform((v) => new Date(v));

const shiftFields = {
  guardId: z.uuid("Satpam tidak valid."),
  startsAt: instant("Jam mulai"),
  endsAt: instant("Jam selesai"),
  /** true = menjaga semua RT; false = hanya RT di `rtIds`. */
  allRts: z.boolean(),
  rtIds: z.array(z.uuid("RT tidak valid.")).max(50).default([]),
  note: z
    .string()
    .trim()
    .max(200, "Catatan maksimal 200 karakter.")
    .optional()
    .transform((v) => v || null),
};

const validTimes = (v: { startsAt?: Date; endsAt?: Date }) => !v.startsAt || !v.endsAt || v.endsAt > v.startsAt;
const timesError = { message: "Jam selesai harus setelah jam mulai.", path: ["endsAt"] };
const withinMax = (v: { startsAt?: Date; endsAt?: Date }) => !v.startsAt || !v.endsAt || v.endsAt.getTime() - v.startsAt.getTime() <= MAX_SHIFT_HOURS * HOUR_MS;
const maxError = { message: `Satu tugas jaga maksimal ${MAX_SHIFT_HOURS} jam.`, path: ["endsAt"] };
const hasArea = (v: { allRts?: boolean; rtIds?: string[] }) => v.allRts !== false || (v.rtIds?.length ?? 0) > 0;
const areaError = { message: "Pilih RT yang dijaga, atau centang semua RT.", path: ["rtIds"] };

export const createShiftSchema = z
  .object(shiftFields)
  .strict()
  .refine(validTimes, timesError)
  .refine(withinMax, maxError)
  .refine(hasArea, areaError);

/** Ubah sebagian; aturan jam & wilayah dicek lagi di service terhadap nilai gabungan. */
export const updateShiftSchema = z
  .object({ ...shiftFields, rtIds: z.array(z.uuid("RT tidak valid.")).max(50) })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Tidak ada data yang diubah.");

export const listShiftsQuery = z
  .object({
    from: instant("Awal rentang"),
    to: instant("Akhir rentang"),
    guardId: z.uuid("Satpam tidak valid.").optional(),
  })
  .refine((v) => v.to > v.from, { message: "Akhir rentang harus setelah awal rentang.", path: ["to"] })
  .refine((v) => v.to.getTime() - v.from.getTime() <= MAX_RANGE_DAYS * DAY_MS, { message: `Rentang maksimal ${MAX_RANGE_DAYS} hari.`, path: ["to"] });

/** Salin jadwal 7 hari mulai `from` ke 7 hari mulai `to` (mis. minggu lalu → minggu ini). */
export const copyWeekSchema = z
  .object({ from: instant("Minggu sumber"), to: instant("Minggu tujuan") })
  .strict()
  .refine((v) => v.to.getTime() !== v.from.getTime(), { message: "Minggu tujuan harus berbeda dari minggu sumber.", path: ["to"] })
  .refine((v) => (v.to.getTime() - v.from.getTime()) % DAY_MS === 0, { message: "Selisih minggu harus dalam hari penuh.", path: ["to"] });

export type CreateShiftInput = z.output<typeof createShiftSchema>;
export type UpdateShiftInput = z.output<typeof updateShiftSchema>;
export type ListShiftsQuery = z.output<typeof listShiftsQuery>;
export type CopyWeekInput = z.output<typeof copyWeekSchema>;

export const shiftRules = { validTimes, withinMax, hasArea, timesError, maxError, areaError, DAY_MS };
