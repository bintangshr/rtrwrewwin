import type { DevicePlatform, Prisma, StaffNotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AuthUser, PermissionKey, RwLevel } from "@/lib/rbac";
import { rwLevel } from "@/lib/rbac";
import { effectivePermissions } from "@/lib/auth/current-user";
import { pushEnabled, sendPush } from "@/lib/push";

// Notifikasi pengurus: disimpan di kotak notifikasi akun pengurus lalu dikirim sebagai push ke aplikasi
// (mode pengurus) yang sesinya masih aktif. Dipanggil SETELAH transaksi utama — kegagalan tidak membatalkan aksi.

export type StaffNotificationInput = { type: StaffNotificationType; title: string; body: string; refId?: string };

/** Simpan & kirim ke akun pengurus (latar belakang; tidak melempar error). */
export async function notifyStaff(userIds: string[], n: StaffNotificationInput, opts: { urgent?: boolean } = {}) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  try {
    await prisma.staffNotification.createMany({ data: ids.map((userId) => ({ userId, ...n })) });
  } catch (e) {
    console.error("Gagal menyimpan notifikasi pengurus:", e);
    return;
  }
  void pushToStaff(ids, n, opts.urgent ?? false);
}

async function pushToStaff(userIds: string[], n: StaffNotificationInput, urgent: boolean) {
  try {
    const devices = await prisma.staffDevice.findMany({
      where: {
        user: { id: { in: userIds }, active: true, deletedAt: null },
        session: { revokedAt: null, expiresAt: { gt: new Date() } },
      },
      select: { token: true },
    });
    const results = await sendPush(
      devices.map((d) => d.token),
      { title: n.title, body: n.body, data: { type: n.type, refId: n.refId ?? "" }, urgent },
    );
    const invalid = results.filter((r) => r.invalidToken).map((r) => r.token);
    if (invalid.length) await prisma.staffDevice.deleteMany({ where: { token: { in: invalid } } });
  } catch (e) {
    console.error("Gagal mengirim push pengurus:", e);
  }
}

/** Jalankan pengiriman tanpa membuat aksi utama gagal (mis. saat mencari penerima). */
export function fireAndForget(task: () => Promise<void>) {
  void task().catch((e) => console.error("Notifikasi pengurus gagal:", e));
}

// ───────────── Penerima ─────────────

const activeStaff: Prisma.UserWhereInput = { active: true, deletedAt: null };

/** Semua pengurus aktif (darurat: semua jabatan punya modul `emergencies`). */
export async function allStaffIds() {
  // Satpam tidak termasuk: mereka hanya menerima darurat saat bertugas (lihat onDutyGuardIds).
  return (await prisma.user.findMany({ where: { ...activeStaff, role: { not: "SECURITY" } }, select: { id: true } })).map((u) => u.id);
}

/** Pengurus RW dengan tingkat akses tertentu (FULL = Ketua / admin tanpa jabatan). */
export async function rwStaffIds(levels: RwLevel[]) {
  const users = await prisma.user.findMany({ where: { ...activeStaff, role: "RW_ADMIN" }, select: { id: true, role: true, position: true } });
  return users.filter((u) => levels.includes(rwLevel(u)!)).map((u) => u.id);
}

/** Ketua & Sekretaris RT (pengelola data warga RT itu). */
export async function rtManagerIds(rtId: string) {
  const users = await prisma.user.findMany({
    where: { ...activeStaff, role: "RT_ADMIN", rtId, position: { in: ["KETUA", "SEKRETARIS"] } },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

/** Pengurus RT yang izin efektifnya memuat `permission`. */
export async function rtStaffWithPermission(rtId: string, permission: PermissionKey) {
  const users = await prisma.user.findMany({ where: { ...activeStaff, role: "RT_ADMIN", rtId }, select: { id: true, position: true } });
  const out: string[] = [];
  for (const u of users) {
    if (u.position && (await effectivePermissions(u.id, rtId, u.position)).has(permission)) out.push(u.id);
  }
  return out;
}

/** Surat menunggu tindakan: WAIT_RT → pengurus RT ber-izin TTD; WAIT_RW → Ketua & Sekretaris RW. */
export async function notifyLetterWaiting(letterId: string) {
  const l = await prisma.letterRequest.findUnique({
    where: { id: letterId },
    select: { status: true, rtId: true, template: { select: { name: true } }, household: { select: { headName: true } }, rt: { select: { code: true } } },
  });
  if (!l || (l.status !== "WAIT_RT" && l.status !== "WAIT_RW")) return;
  const ids = l.status === "WAIT_RT" ? await rtStaffWithPermission(l.rtId, "letter.sign_rt") : await rwStaffIds(["FULL", "SEKRETARIS"]);
  await notifyStaff(ids, {
    type: "LETTER_WAITING",
    title: l.status === "WAIT_RT" ? "Surat menunggu TTD RT" : "Surat menunggu TTD RW",
    body: `${l.template.name} — ${l.household.headName} (${l.rt.code})`,
    refId: letterId,
  });
}

// ───────────── Endpoint pengurus ─────────────

/** Daftarkan token FCM aplikasi pengurus (setelah login & saat token berganti); terikat ke sesi ini. */
export async function registerStaffDevice(user: AuthUser, token: string, platform: DevicePlatform) {
  await prisma.staffDevice.upsert({
    where: { token },
    update: { userId: user.id, sessionId: user.sessionId, platform },
    create: { token, userId: user.id, sessionId: user.sessionId, platform },
  });
  return { registered: true, pushEnabled: pushEnabled() };
}

export async function removeStaffDevice(user: AuthUser, token: string) {
  await prisma.staffDevice.deleteMany({ where: { token, userId: user.id } });
}

export async function listStaffNotifications(user: AuthUser, page: number, pageSize: number) {
  const where = { userId: user.id };
  const [rows, total, unread] = await prisma.$transaction([
    prisma.staffNotification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.staffNotification.count({ where }),
    prisma.staffNotification.count({ where: { ...where, readAt: null } }),
  ]);
  return {
    data: rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, refId: n.refId, read: Boolean(n.readAt), createdAt: n.createdAt })),
    meta: { page, pageSize, total, unread },
  };
}

/** Tandai dibaca: `ids` tertentu, atau semua bila `ids` tidak dikirim. */
export async function markStaffNotificationsRead(user: AuthUser, ids?: string[]) {
  const { count } = await prisma.staffNotification.updateMany({
    where: { userId: user.id, readAt: null, ...(ids && { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
  const unread = await prisma.staffNotification.count({ where: { userId: user.id, readAt: null } });
  return { updated: count, unread };
}
