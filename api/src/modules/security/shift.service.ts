import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { isSecurityManager, type AuthUser } from "@/lib/rbac";
import { fireAndForget, notifyStaff } from "@/modules/notifications/staff-notification.service";
import { assertActiveGuard } from "./guard.service";
import { shiftRules, type CopyWeekInput, type CreateShiftInput, type ListShiftsQuery, type UpdateShiftInput } from "./security.schema";

// Jadwal jaga satpam (dinamis): satu baris = satu satpam, jam mulai–selesai, dan RT yang dijaga (atau semua RT).
// "Sedang bertugas" = startsAt ≤ sekarang < endsAt. Satpam yang bertugas tampil di aplikasi warga RT-nya
// dan boleh menangani peringatan darurat di semua RT.

const shiftInclude = {
  guard: { select: { id: true, name: true, phone: true, active: true, deletedAt: true } },
  rts: { select: { rt: { select: { id: true, code: true } } }, orderBy: { rt: { code: "asc" } } },
} satisfies Prisma.SecurityShiftInclude;
type ShiftRow = Prisma.SecurityShiftGetPayload<{ include: typeof shiftInclude }>;

export function toShift(r: ShiftRow) {
  return {
    id: r.id,
    guard: { id: r.guard.id, name: r.guard.name, phone: r.guard.phone, active: r.guard.active && !r.guard.deletedAt },
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    allRts: r.allRts,
    rts: r.rts.map((x) => x.rt),
    note: r.note,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}
export type Shift = ReturnType<typeof toShift>;

/** Tumpang tindih dengan rentang [from, to). */
const overlapping = (from: Date, to: Date): Prisma.SecurityShiftWhereInput => ({ startsAt: { lt: to }, endsAt: { gt: from } });
const activeGuard: Prisma.UserWhereInput = { active: true, deletedAt: null };

// ───────────── Format untuk notifikasi (WIB) ─────────────

const WIB_MS = 7 * 3600_000;
const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const pad = (n: number) => String(n).padStart(2, "0");
const wib = (d: Date) => new Date(d.getTime() + WIB_MS);
const hm = (d: Date) => `${pad(wib(d).getUTCHours())}.${pad(wib(d).getUTCMinutes())}`;
const day = (d: Date) => `${DAYS[wib(d).getUTCDay()]} ${wib(d).getUTCDate()} ${MONTHS[wib(d).getUTCMonth()]}`;

/** "Sen 21 Okt 22.00–06.00 · RT 01, RT 02" */
export function shiftLabel(s: { startsAt: Date; endsAt: Date; allRts: boolean; rts: { code: string }[] }) {
  return `${day(s.startsAt)} ${hm(s.startsAt)}–${hm(s.endsAt)} · ${s.allRts ? "Semua RT" : s.rts.map((r) => r.code).join(", ")}`;
}

function notifyGuard(guardId: string, title: string, body: string, refId?: string) {
  fireAndForget(() => notifyStaff([guardId], { type: "SHIFT_ASSIGNED", title, body, refId }));
}

// ───────────── Daftar ─────────────

/** PIC & Ketua RW melihat semua jadwal (opsional per satpam); satpam hanya jadwalnya sendiri. */
export async function listShifts(user: AuthUser, query: ListShiftsQuery) {
  const guardId = user.role === "SECURITY" ? user.id : query.guardId;
  if (user.role !== "SECURITY" && !isSecurityManager(user)) throw errors.forbidden();
  const rows = await prisma.securityShift.findMany({
    where: { ...overlapping(query.from, query.to), ...(guardId && { guardId }) },
    include: shiftInclude,
    orderBy: [{ startsAt: "asc" }, { guard: { name: "asc" } }],
  });
  return { data: rows.map(toShift) };
}

// ───────────── Ubah jadwal (PIC Keamanan / Ketua RW) ─────────────

type Tx = Prisma.TransactionClient;

async function assertRtsExist(tx: Tx, rtIds: string[]) {
  const ids = [...new Set(rtIds)];
  const found = await tx.rt.count({ where: { id: { in: ids }, deletedAt: null } });
  if (found !== ids.length) throw new ApiError(422, "VALIDATION_ERROR", "Ada RT yang tidak ditemukan.", { field: "rtIds" });
  return ids;
}

/** Satu satpam tidak boleh punya dua tugas yang jamnya tumpang tindih. */
async function assertNoOverlap(tx: Tx, guardId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
  const clash = await tx.securityShift.findFirst({
    where: { guardId, ...overlapping(startsAt, endsAt), ...(excludeId && { id: { not: excludeId } }) },
    include: shiftInclude,
  });
  if (clash) {
    throw new ApiError(409, "GUARD_SHIFT_OVERLAP", `${clash.guard.name} sudah terjadwal ${shiftLabel(toShift(clash))}.`, { id: clash.id });
  }
}

export async function createShift(input: CreateShiftInput, actor: Actor) {
  const row = await prisma.$transaction(
    async (tx) => {
      await assertActiveGuard(tx, input.guardId);
      const rtIds = input.allRts ? [] : await assertRtsExist(tx, input.rtIds);
      await assertNoOverlap(tx, input.guardId, input.startsAt, input.endsAt);
      const created = await tx.securityShift.create({
        data: {
          guardId: input.guardId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          allRts: input.allRts,
          note: input.note,
          createdById: actor.id,
          rts: { create: rtIds.map((rtId) => ({ rtId })) },
        },
        include: shiftInclude,
      });
      await audit(actor, "SHIFT_CREATE", "security_shift", created.id, { guardId: input.guardId }, tx);
      return created;
    },
    { isolationLevel: "Serializable" },
  );
  const shift = toShift(row);
  if (shift.endsAt > new Date()) notifyGuard(shift.guard.id, "Jadwal jaga baru", shiftLabel(shift), shift.id);
  return shift;
}

/** Tugas yang sudah selesai adalah riwayat: tidak bisa diubah atau dihapus. */
function assertNotEnded(endsAt: Date) {
  if (endsAt <= new Date()) throw new ApiError(422, "SHIFT_ENDED", "Tugas jaga yang sudah selesai tidak bisa diubah.");
}

export async function updateShift(id: string, input: UpdateShiftInput, actor: Actor) {
  const { before, after } = await prisma.$transaction(
    async (tx) => {
      const current = await tx.securityShift.findUnique({ where: { id }, include: shiftInclude });
      if (!current) throw errors.notFound("Jadwal jaga tidak ditemukan.");
      assertNotEnded(current.endsAt);

      const next = {
        guardId: input.guardId ?? current.guardId,
        startsAt: input.startsAt ?? current.startsAt,
        endsAt: input.endsAt ?? current.endsAt,
        allRts: input.allRts ?? current.allRts,
        rtIds: input.rtIds ?? current.rts.map((r) => r.rt.id),
      };
      if (!shiftRules.validTimes(next)) throw new ApiError(422, "VALIDATION_ERROR", shiftRules.timesError.message, { field: "endsAt" });
      if (!shiftRules.withinMax(next)) throw new ApiError(422, "VALIDATION_ERROR", shiftRules.maxError.message, { field: "endsAt" });
      if (!shiftRules.hasArea(next)) throw new ApiError(422, "VALIDATION_ERROR", shiftRules.areaError.message, { field: "rtIds" });

      if (input.guardId && input.guardId !== current.guardId) await assertActiveGuard(tx, input.guardId);
      const rtIds = next.allRts ? [] : await assertRtsExist(tx, next.rtIds);
      await assertNoOverlap(tx, next.guardId, next.startsAt, next.endsAt, id);

      const updated = await tx.securityShift.update({
        where: { id },
        data: {
          guardId: next.guardId,
          startsAt: next.startsAt,
          endsAt: next.endsAt,
          allRts: next.allRts,
          ...(input.note !== undefined && { note: input.note }),
          rts: { deleteMany: {}, create: rtIds.map((rtId) => ({ rtId })) },
        },
        include: shiftInclude,
      });
      await audit(actor, "SHIFT_UPDATE", "security_shift", id, { fields: Object.keys(input) }, tx);
      return { before: toShift(current), after: toShift(updated) };
    },
    { isolationLevel: "Serializable" },
  );

  if (before.guard.id !== after.guard.id) {
    notifyGuard(before.guard.id, "Jadwal jaga dibatalkan", `${shiftLabel(before)} dialihkan ke satpam lain.`);
    notifyGuard(after.guard.id, "Jadwal jaga baru", shiftLabel(after), after.id);
  } else if (shiftLabel(before) !== shiftLabel(after)) {
    notifyGuard(after.guard.id, "Jadwal jaga diubah", `${shiftLabel(after)} (sebelumnya ${shiftLabel(before)}).`, after.id);
  }
  return after;
}

export async function deleteShift(id: string, actor: Actor) {
  const removed = await prisma.$transaction(async (tx) => {
    const current = await tx.securityShift.findUnique({ where: { id }, include: shiftInclude });
    if (!current) throw errors.notFound("Jadwal jaga tidak ditemukan.");
    assertNotEnded(current.endsAt);
    await tx.securityShift.delete({ where: { id } });
    await audit(actor, "SHIFT_DELETE", "security_shift", id, { guardId: current.guardId, startsAt: current.startsAt.toISOString(), endsAt: current.endsAt.toISOString() }, tx);
    return toShift(current);
  });
  notifyGuard(removed.guard.id, "Jadwal jaga dibatalkan", shiftLabel(removed));
}

/**
 * Salin semua tugas 7 hari mulai `from` ke 7 hari mulai `to` (jam & RT sama, tanggal digeser).
 * Dilewati: satpam yang sudah nonaktif, tugas yang hasilnya sudah lewat, atau bentrok dengan jadwal yang ada.
 */
export async function copyWeek(input: CopyWeekInput, actor: Actor) {
  const delta = input.to.getTime() - input.from.getTime();
  const sourceEnd = new Date(input.from.getTime() + 7 * shiftRules.DAY_MS);
  const now = new Date();

  const result = await prisma.$transaction(
    async (tx) => {
      const source = await tx.securityShift.findMany({
        where: { startsAt: { gte: input.from, lt: sourceEnd } },
        include: shiftInclude,
        orderBy: { startsAt: "asc" },
      });
      const created: Shift[] = [];
      const skipped: { guard: string; shift: string; reason: string }[] = [];
      for (const s of source) {
        const startsAt = new Date(s.startsAt.getTime() + delta);
        const endsAt = new Date(s.endsAt.getTime() + delta);
        const label = shiftLabel({ ...toShift(s), startsAt, endsAt });
        const skip = (reason: string) => skipped.push({ guard: s.guard.name, shift: label, reason });
        if (!s.guard.active || s.guard.deletedAt) {
          skip("Satpam sudah nonaktif");
          continue;
        }
        if (endsAt <= now) {
          skip("Waktunya sudah lewat");
          continue;
        }
        const clash = await tx.securityShift.findFirst({ where: { guardId: s.guardId, ...overlapping(startsAt, endsAt) }, select: { id: true } });
        if (clash) {
          skip("Bentrok dengan jadwal yang sudah ada");
          continue;
        }
        const row = await tx.securityShift.create({
          data: {
            guardId: s.guardId,
            startsAt,
            endsAt,
            allRts: s.allRts,
            note: s.note,
            createdById: actor.id,
            rts: { create: s.rts.map((r) => ({ rtId: r.rt.id })) },
          },
          include: shiftInclude,
        });
        created.push(toShift(row));
      }
      await audit(actor, "SHIFT_COPY_WEEK", "security_shift", null, { from: input.from.toISOString(), to: input.to.toISOString(), created: created.length, skipped: skipped.length }, tx);
      return { created, skipped };
    },
    { isolationLevel: "Serializable", timeout: 20_000 },
  );

  // Satu notifikasi per satpam, bukan satu per tugas.
  const perGuard = new Map<string, Shift[]>();
  for (const s of result.created) perGuard.set(s.guard.id, [...(perGuard.get(s.guard.id) ?? []), s]);
  for (const [guardId, shifts] of perGuard) {
    notifyGuard(guardId, `${shifts.length} jadwal jaga baru`, shifts.map(shiftLabel).slice(0, 3).join("; ") + (shifts.length > 3 ? "; …" : ""));
  }
  return { created: result.created.length, skipped: result.skipped, data: result.created };
}

// ───────────── Yang sedang bertugas ─────────────

const onDutyWhere = (at: Date): Prisma.SecurityShiftWhereInput => ({ startsAt: { lte: at }, endsAt: { gt: at }, guard: activeGuard });

/** Tugas satpam ini yang sedang berjalan (null = tidak sedang bertugas). */
export async function currentShiftOf(userId: string, at = new Date()) {
  const row = await prisma.securityShift.findFirst({ where: { guardId: userId, ...onDutyWhere(at) }, include: shiftInclude, orderBy: { endsAt: "desc" } });
  return row ? toShift(row) : null;
}

/** ID satpam yang sedang bertugas (penerima push darurat). */
export async function onDutyGuardIds(at = new Date()) {
  const rows = await prisma.securityShift.findMany({ where: onDutyWhere(at), select: { guardId: true } });
  return [...new Set(rows.map((r) => r.guardId))];
}

/** Untuk pengurus: semua satpam yang sedang bertugas. */
export async function listOnDuty(at = new Date()) {
  const rows = await prisma.securityShift.findMany({ where: onDutyWhere(at), include: shiftInclude, orderBy: [{ endsAt: "asc" }] });
  return { at, data: rows.map(toShift) };
}

const coversRt = (rtId: string): Prisma.SecurityShiftWhereInput => ({ OR: [{ allRts: true }, { rts: { some: { rtId } } }] });

/** Untuk warga: satpam yang sedang menjaga RT-nya, dan tugas berikutnya dalam 24 jam. */
export async function onDutyForRt(rtId: string, at = new Date()) {
  const until = new Date(at.getTime() + shiftRules.DAY_MS);
  const [current, next] = await Promise.all([
    prisma.securityShift.findMany({ where: { AND: [onDutyWhere(at), coversRt(rtId)] }, include: shiftInclude, orderBy: { endsAt: "asc" } }),
    prisma.securityShift.findMany({
      where: { AND: [{ startsAt: { gt: at, lt: until }, guard: activeGuard }, coversRt(rtId)] },
      include: shiftInclude,
      orderBy: { startsAt: "asc" },
      take: 10,
    }),
  ]);
  // Warga boleh menghubungi satpam: nama, No. HP, jam tugas, RT yang dijaga (tanpa catatan internal PIC).
  const view = (r: ShiftRow) => {
    const s = toShift(r);
    return { id: s.id, guard: { name: s.guard.name, phone: s.guard.phone }, startsAt: s.startsAt, endsAt: s.endsAt, allRts: s.allRts, rts: s.rts };
  };
  return { at, current: current.map(view), next: next.map(view) };
}
