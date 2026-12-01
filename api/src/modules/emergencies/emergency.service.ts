import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { rtScope, type AuthUser } from "@/lib/rbac";
import type { AuthWarga } from "@/lib/auth/warga";
import { activeHouseholdIds, notifyHouseholds } from "@/modules/notifications/notification.service";
import { allStaffIds, fireAndForget, notifyStaff } from "@/modules/notifications/staff-notification.service";
import { currentShiftOf, onDutyGuardIds } from "@/modules/security/shift.service";
import { EMERGENCY_CATEGORIES, type CreateEmergencyInput, type CreateStaffEmergencyInput, type ListEmergenciesQuery } from "./emergency.schema";

// Tombol darurat: peringatan dikirim (push + kotak notifikasi) ke semua warga se-RW dan semua pengurus.
// Pengirimnya warga (alamat dari data KK) atau pengurus (lokasi ditulis sendiri, No. HP ikut ditampilkan).
// Alur: ACTIVE → (opsional) HANDLING saat satpam/pengurus menekan "Saya tangani" → RESOLVED (selesai, dengan catatan),
// atau CANCELLED oleh pengirim (salah tekan). Satpam hanya bisa menangani/menutup saat sedang bertugas (semua RT).

const include = {
  household: { select: { headName: true, houseNo: true, street: true, phone: true } },
  sender: { select: { name: true, role: true, position: true, title: true, phone: true, rt: { select: { code: true } } } },
  rt: { select: { id: true, code: true } },
  closedBy: { select: { name: true } },
  handledBy: { select: { name: true, role: true, position: true, title: true, phone: true, rt: { select: { code: true } } } },
} satisfies Prisma.EmergencyAlertInclude;
type Row = Prisma.EmergencyAlertGetPayload<{ include: typeof include }>;

const POSITION = { KETUA: "Ketua", SEKRETARIS: "Sekretaris", BENDAHARA: "Bendahara", STAF: "Staf", KEAMANAN: "PIC Keamanan" } as const;

/** Status yang masih terbuka (belum selesai / dibatalkan). */
export const OPEN_STATUSES = ["ACTIVE", "HANDLING"] as const;
const isOpen = (status: string) => (OPEN_STATUSES as readonly string[]).includes(status);

/** "Ketua RT 01", "Sekretaris RW", "Admin RW", "Satpam". */
export function staffTitle(u: { role: string; position: keyof typeof POSITION | null; title: string | null; rt: { code: string } | null }) {
  if (u.role === "SECURITY") return "Satpam";
  if (u.role === "RW_ADMIN") return u.position ? `${POSITION[u.position]} RW` : "Admin RW";
  const pos = u.position === "STAF" && u.title ? u.title : u.position ? POSITION[u.position] : "Pengurus";
  return `${pos} ${u.rt?.code ?? "RT"}`;
}

function senderOf(r: Row) {
  const rt = r.rt?.code ?? "RW";
  if (r.household) {
    return { type: "WARGA" as const, name: r.household.headName, title: null, rt, rtId: r.rtId, houseNo: r.household.houseNo, street: r.household.street };
  }
  const s = r.sender!;
  return { type: "STAFF" as const, name: s.name, title: staffTitle(s), rt, rtId: r.rtId, houseNo: null, street: null, phone: s.phone };
}

function toItem(r: Row) {
  return {
    id: r.id,
    category: r.category,
    categoryLabel: EMERGENCY_CATEGORIES[r.category],
    message: r.message,
    location: r.location,
    status: r.status,
    sender: senderOf(r),
    createdAt: r.createdAt,
    closedAt: r.closedAt,
    closedBy: r.closedBy?.name ?? null,
    closeNote: r.closeNote,
    /** Yang menekan "Saya tangani"; No. HP hanya untuk satpam (boleh dihubungi warga). */
    handledBy: r.handledBy
      ? { name: r.handledBy.name, title: staffTitle(r.handledBy), phone: r.handledBy.role === "SECURITY" ? r.handledBy.phone : null }
      : null,
    handledAt: r.handledAt,
  };
}

/**
 * Yang boleh menangani & menandai selesai: pengurus RW, pengurus RT tempat kejadian,
 * atau satpam yang sedang bertugas. Pengirim hanya boleh membatalkan.
 */
const canClose = (user: AuthUser, r: { rtId: string | null; senderUserId: string | null }, onDuty: boolean) =>
  user.role === "RW_ADMIN" ||
  (user.role === "RT_ADMIN" && r.rtId !== null && user.rtId === r.rtId) ||
  (user.role === "SECURITY" && onDuty);

/** Satpam: cek jadwal jaga sekali per permintaan. Pengurus lain tidak bergantung jadwal. */
const dutyOf = async (user: AuthUser) => user.role === "SECURITY" && (await currentShiftOf(user.id)) !== null;

/** Untuk pengurus: No. HP pengirim (warga maupun pengurus) dan tindakan yang boleh dilakukan. */
const toStaffItem = (user: AuthUser, r: Row, onDuty: boolean) => {
  const item = toItem(r);
  const mine = r.senderUserId === user.id;
  return {
    ...item,
    sender: { ...item.sender, phone: r.household ? r.household.phone : (r.sender?.phone ?? null) },
    mine,
    canCancel: mine && isOpen(r.status),
    canHandle: !mine && r.status === "ACTIVE" && canClose(user, r, onDuty),
    canResolve: !mine && isOpen(r.status) && canClose(user, r, onDuty),
  };
};

/** Filter status: "ACTIVE" = semua yang masih terbuka (aktif + sedang ditangani), agar aplikasi lama tetap benar. */
const statusWhere = (status: string | undefined): Prisma.EmergencyAlertWhereInput =>
  !status ? {} : status === "ACTIVE" ? { status: { in: [...OPEN_STATUSES] } } : { status: status as Row["status"] };

/** "Budi Santoso · RT 01 · No. 12, Jl. Mawar" / "Budi · Ketua RT 01 · Lokasi: pos ronda" */
function senderLine(r: Row) {
  const s = senderOf(r);
  if (s.type === "STAFF") return [s.name, s.title, r.location && `Lokasi: ${r.location}`].filter(Boolean).join(" · ");
  return [s.name, s.rt, [s.houseNo && `No. ${s.houseNo}`, s.street].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
}

/** Kirim ke semua KK se-RW kecuali KK pengirim. */
async function broadcast(r: Row, title: string, body: string, urgent: boolean, excludeHouseholdId: string | null) {
  const ids = (await activeHouseholdIds("all")).filter((id) => id !== excludeHouseholdId);
  await notifyHouseholds(ids, { type: "EMERGENCY", title, body, refId: r.id }, { urgent });
}

/** Push darurat baru ke semua pengurus dan satpam yang sedang bertugas, kecuali pengirimnya. */
function alertStaff(r: Row, title: string, body: string) {
  fireAndForget(async () => {
    const ids = [...(await allStaffIds()), ...(await onDutyGuardIds())].filter((id) => id !== r.senderUserId);
    await notifyStaff(ids, { type: "EMERGENCY_NEW", title, body, refId: r.id }, { urgent: true });
  });
}

const activeExists = (id: string, staff: boolean) =>
  new ApiError(
    409,
    "EMERGENCY_ACTIVE",
    staff ? "Masih ada peringatan darurat aktif yang Anda kirim. Batalkan dulu." : "Masih ada peringatan darurat aktif dari keluarga Anda. Batalkan dulu.",
    { id },
  );

/** Buat peringatan (satu aktif per pengirim; tombol ditekan dua kali bersamaan → 409). */
async function createOnce(owner: Prisma.EmergencyAlertWhereInput, staff: boolean, data: Prisma.EmergencyAlertUncheckedCreateInput, actor: Actor) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const active = await tx.emergencyAlert.findFirst({ where: { ...owner, status: { in: [...OPEN_STATUSES] } }, select: { id: true } });
        if (active) throw activeExists(active.id, staff);
        const created = await tx.emergencyAlert.create({ data, include });
        await audit(actor, "EMERGENCY_CREATE", "emergency_alert", created.id, { category: data.category, ...(staff && { by: "staff" }) }, tx);
        return created;
      },
      { isolationLevel: "Serializable" },
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034") {
      const active = await prisma.emergencyAlert.findFirst({ where: { ...owner, status: { in: [...OPEN_STATUSES] } }, select: { id: true } });
      if (active) throw activeExists(active.id, staff);
    }
    throw err;
  }
}

/** Pemberitahuan penutupan ke semua warga. */
async function announceClosed(r: Row, title: string, body: string) {
  await broadcast(r, title, body, false, r.householdId);
}

async function linkedHouseholdOf(userId: string) {
  return prisma.user.findUnique({ where: { id: userId }, select: { household: { select: { id: true, rtId: true, deletedAt: true } } } }).then((u) =>
    u?.household && !u.household.deletedAt ? u.household : null,
  );
}

// ───────────── Warga ─────────────

export async function createEmergency(warga: AuthWarga, input: CreateEmergencyInput, actor: Actor) {
  const row = await createOnce(
    { householdId: warga.householdId },
    false,
    { householdId: warga.householdId, accountId: warga.accountId, rtId: warga.rtId, category: input.category, message: input.message },
    actor,
  );
  const label = EMERGENCY_CATEGORIES[row.category];
  const body = [row.message, senderLine(row)].filter(Boolean).join(" — ");
  await broadcast(row, `DARURAT: ${label}`, body, true, row.householdId);
  alertStaff(row, `DARURAT: ${label}`, body);
  return toItem(row);
}

const forWarga = (warga: AuthWarga, r: Row) => ({ ...toItem(r), mine: r.householdId !== null && r.householdId === warga.householdId });

/** Semua peringatan se-RW (aktif lebih dulu, lalu terbaru); `mine` = dikirim keluarga ini. */
export async function listEmergenciesForWarga(warga: AuthWarga, query: ListEmergenciesQuery) {
  const where = statusWhere(query.status);
  const [rows, total, active] = await prisma.$transaction([
    prisma.emergencyAlert.findMany({
      where,
      include,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.emergencyAlert.count({ where }),
    prisma.emergencyAlert.count({ where: statusWhere("ACTIVE") }),
  ]);
  return {
    data: rows.map((r) => forWarga(warga, r)),
    meta: { page: query.page, pageSize: query.pageSize, total, active },
  };
}

export async function getEmergencyForWarga(warga: AuthWarga, id: string) {
  const r = await prisma.emergencyAlert.findUnique({ where: { id }, include });
  if (!r) throw errors.notFound("Peringatan darurat tidak ditemukan.");
  return forWarga(warga, r);
}

/** Pengirim membatalkan peringatannya; warga lain diberi tahu. */
export async function cancelEmergency(warga: AuthWarga, id: string, actor: Actor) {
  const row = await cancelBy({ id, householdId: warga.householdId }, actor);
  return toItem(row);
}

async function cancelBy(where: Prisma.EmergencyAlertWhereInput, actor: Actor) {
  const row = await prisma.$transaction(async (tx) => {
    const r = await tx.emergencyAlert.findFirst({ where });
    if (!r) throw errors.notFound("Peringatan darurat tidak ditemukan.");
    if (!isOpen(r.status)) throw new ApiError(422, "EMERGENCY_CLOSED", "Peringatan ini sudah ditutup.");
    const updated = await tx.emergencyAlert.update({ where: { id: r.id }, data: { status: "CANCELLED", closedAt: new Date() }, include });
    await audit(actor, "EMERGENCY_CANCEL", "emergency_alert", r.id, undefined, tx);
    return updated;
  });
  await announceClosed(row, `Dibatalkan: ${EMERGENCY_CATEGORIES[row.category]}`, `Peringatan dari ${senderLine(row)} dibatalkan oleh pengirim.`);
  return row;
}

// ───────────── Pengurus ─────────────

/**
 * Pengurus menekan tombol darurat tanpa akun warga: lokasi wajib, nama & jabatan + No. HP ditampilkan.
 * RT kejadian = RT pengurus (atau RT KK yang ditautkan); pengurus RW tanpa RT → null.
 */
export async function createStaffEmergency(user: AuthUser, input: CreateStaffEmergencyInput, actor: Actor) {
  const linked = await linkedHouseholdOf(user.id);
  const row = await createOnce(
    { senderUserId: user.id },
    true,
    { senderUserId: user.id, rtId: user.rtId ?? linked?.rtId ?? null, category: input.category, message: input.message, location: input.location },
    actor,
  );
  const label = EMERGENCY_CATEGORIES[row.category];
  const body = [row.message, senderLine(row)].filter(Boolean).join(" — ");
  await broadcast(row, `DARURAT: ${label}`, body, true, linked?.id ?? null);
  alertStaff(row, `DARURAT: ${label}`, body);
  return toStaffItem(user, row, await dutyOf(user));
}

/** Pengurus pengirim membatalkan peringatannya sendiri. */
export async function cancelStaffEmergency(user: AuthUser, id: string, actor: Actor) {
  return toStaffItem(user, await cancelBy({ id, senderUserId: user.id }, actor), await dutyOf(user));
}

export async function listEmergencies(user: AuthUser, query: ListEmergenciesQuery) {
  // RT hanya melihat kejadian RT-nya (termasuk PII pengirim); RW melihat semua.
  const base: Prisma.EmergencyAlertWhereInput[] = [{ ...rtScope(user) }];
  if (user.role === "RW_ADMIN" && query.rtId) base.push({ rtId: query.rtId });
  const where: Prisma.EmergencyAlertWhereInput = { AND: [...base, statusWhere(query.status)] };
  const [rows, total, active] = await prisma.$transaction([
    prisma.emergencyAlert.findMany({
      where,
      include,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.emergencyAlert.count({ where }),
    prisma.emergencyAlert.count({ where: { AND: [...base, statusWhere("ACTIVE")] } }),
  ]);
  const onDuty = await dutyOf(user);
  return {
    data: rows.map((r) => toStaffItem(user, r, onDuty)),
    meta: { page: query.page, pageSize: query.pageSize, total, active },
  };
}

export async function getEmergency(user: AuthUser, id: string) {
  const r = await prisma.emergencyAlert.findFirst({
    where: { id, ...rtScope(user) },
    include,
  });
  if (!r) throw errors.notFound("Peringatan darurat tidak ditemukan.");
  return toStaffItem(user, r, await dutyOf(user));
}

const closeForbidden = (user: AuthUser) =>
  errors.forbidden(
    user.role === "SECURITY"
      ? "Anda tidak sedang bertugas. Hanya satpam yang sedang bertugas yang dapat menangani peringatan darurat."
      : "Hanya pengurus RW, pengurus RT tempat kejadian, atau satpam yang bertugas yang dapat menangani peringatan ini.",
  );

/**
 * "Saya tangani": tandai peringatan sedang ditangani (satu penangan). Pengirim, satpam lain yang bertugas,
 * dan pengurus diberi tahu agar tidak dobel mengirim bantuan.
 */
export async function handleEmergency(user: AuthUser, id: string, actor: Actor) {
  const onDuty = await dutyOf(user);
  const row = await prisma.$transaction(
    async (tx) => {
      const r = await tx.emergencyAlert.findUnique({ where: { id }, include });
      if (!r) throw errors.notFound("Peringatan darurat tidak ditemukan.");
      if (r.senderUserId === user.id) {
        throw errors.forbidden("Peringatan ini kiriman Anda. Batalkan, jangan tandai ditangani.");
      }
      if (!canClose(user, r, onDuty)) throw closeForbidden(user);
      if (r.status === "HANDLING") {
        throw new ApiError(409, "EMERGENCY_HANDLED", `Peringatan ini sudah ditangani ${r.handledBy?.name ?? "petugas lain"}.`);
      }
      if (r.status !== "ACTIVE") throw new ApiError(422, "EMERGENCY_CLOSED", "Peringatan ini sudah ditutup.");
      const updated = await tx.emergencyAlert.update({ where: { id }, data: { status: "HANDLING", handledById: user.id, handledAt: new Date() }, include });
      await audit(actor, "EMERGENCY_HANDLE", "emergency_alert", id, undefined, tx);
      return updated;
    },
    { isolationLevel: "Serializable" },
  );

  const label = EMERGENCY_CATEGORIES[row.category];
  const who = `${user.name} (${staffTitle(row.handledBy!)})`;
  const title = `Sedang ditangani: ${label}`;
  if (row.householdId) {
    await notifyHouseholds([row.householdId], { type: "EMERGENCY", title, body: `${who} sedang menuju lokasi.`, refId: row.id }, { urgent: false });
  }
  fireAndForget(async () => {
    const ids = [...(row.senderUserId ? [row.senderUserId] : []), ...(await onDutyGuardIds()), ...(await allStaffIds())].filter((x) => x !== user.id);
    await notifyStaff(ids, { type: "EMERGENCY_HANDLING", title, body: `${senderLine(row)} — ditangani ${who}.`, refId: row.id });
  });
  return toStaffItem(user, row, onDuty);
}

/** Tandai selesai; semua warga diberi tahu. Satpam wajib menulis catatan (apa yang terjadi / tindakan). */
export async function resolveEmergency(user: AuthUser, id: string, note: string | null, actor: Actor) {
  if (user.role === "SECURITY" && !note) {
    throw new ApiError(422, "VALIDATION_ERROR", "Tulis catatan singkat penanganan (mis. sudah diamankan, warga aman).", { field: "note" });
  }
  const onDuty = await dutyOf(user);
  const row = await prisma.$transaction(async (tx) => {
    const r = await tx.emergencyAlert.findUnique({ where: { id } });
    if (!r) throw errors.notFound("Peringatan darurat tidak ditemukan.");
    if (r.senderUserId === user.id) {
      throw errors.forbidden("Peringatan ini kiriman Anda. Batalkan, jangan tandai selesai.");
    }
    if (!canClose(user, r, onDuty)) throw closeForbidden(user);
    if (!isOpen(r.status)) throw new ApiError(422, "EMERGENCY_CLOSED", "Peringatan ini sudah ditutup.");
    const updated = await tx.emergencyAlert.update({
      where: { id },
      data: { status: "RESOLVED", closedAt: new Date(), closedById: user.id, closeNote: note },
      include,
    });
    await audit(actor, "EMERGENCY_RESOLVE", "emergency_alert", id, note ? { note } : undefined, tx);
    return updated;
  });
  await announceClosed(
    row,
    `Sudah ditangani: ${EMERGENCY_CATEGORIES[row.category]}`,
    [`Kejadian dari ${senderLine(row)} sudah ditangani ${user.name}.`, note].filter(Boolean).join(" "),
  );
  return toStaffItem(user, row, onDuty);
}
