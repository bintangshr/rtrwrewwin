import type { DevicePlatform, NotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { AuthWarga } from "@/lib/auth/warga";
import { pushEnabled, sendPush } from "@/lib/push";
import { recognizedHousehold } from "@/modules/households/household.scope";

// Notifikasi aplikasi warga: disimpan di kotak notifikasi (per KK) lalu dikirim sebagai push ke perangkat
// yang sesinya masih aktif. Dipanggil SETELAH transaksi utama selesai — kegagalan notifikasi tidak
// membatalkan aksi pengurus.

export type NotificationInput = { type: NotificationType; title: string; body: string; refId?: string };
type PushOptions = { urgent?: boolean };

/** Simpan notifikasi untuk KK lalu kirim push (latar belakang; tidak menunggu & tidak melempar error). */
export async function notifyHouseholds(householdIds: string[], n: NotificationInput, opts: PushOptions = {}) {
  const ids = [...new Set(householdIds)];
  if (!ids.length) return;
  try {
    await prisma.wargaNotification.createMany({ data: ids.map((householdId) => ({ householdId, ...n })) });
  } catch (e) {
    console.error("Gagal menyimpan notifikasi warga:", e);
    return;
  }
  void pushToHouseholds(ids, n, opts);
}

export const notifyHousehold = (householdId: string, n: NotificationInput) => notifyHouseholds([householdId], n);

async function pushToHouseholds(householdIds: string[], n: NotificationInput, opts: PushOptions) {
  try {
    const devices = await prisma.wargaDevice.findMany({
      where: {
        // PENDING yang tertaut ke data KK pengurus belum menerima push (lihat AuthWarga.householdLocked).
        account: {
          householdId: { in: householdIds },
          active: true,
          OR: [{ approval: "APPROVED" }, { approval: "PENDING", household: { registeredVia: "SELF" } }],
        },
        session: { revokedAt: null, expiresAt: { gt: new Date() } },
      },
      select: { token: true },
    });
    const results = await sendPush(
      devices.map((d) => d.token),
      { title: n.title, body: n.body, data: { type: n.type, refId: n.refId ?? "" }, urgent: opts.urgent },
    );
    const invalid = results.filter((r) => r.invalidToken).map((r) => r.token);
    if (invalid.length) await prisma.wargaDevice.deleteMany({ where: { token: { in: invalid } } });
  } catch (e) {
    console.error("Gagal mengirim push notification:", e);
  }
}

/** KK aktif di RT-RT tertentu (atau semua RT) — untuk pengumuman. */
export async function activeHouseholdIds(rtIds: string[] | "all") {
  const rows = await prisma.household.findMany({
    where: { deletedAt: null, status: "ACTIVE", AND: [recognizedHousehold], ...(rtIds !== "all" && { rtId: { in: rtIds } }) },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

// ───────────── Endpoint warga ─────────────

/** Daftarkan token FCM perangkat ini (dipanggil setelah login & saat token diperbarui). */
export async function registerDevice(warga: AuthWarga, token: string, platform: DevicePlatform) {
  // Satu token = satu perangkat; bila sebelumnya milik akun lain (ganti akun di HP yang sama), pindahkan.
  await prisma.wargaDevice.upsert({
    where: { token },
    update: { accountId: warga.accountId, sessionId: warga.sessionId, platform },
    create: { token, accountId: warga.accountId, sessionId: warga.sessionId, platform },
  });
  return { registered: true, pushEnabled: pushEnabled() };
}

/** Hapus token saat logout / notifikasi dimatikan di perangkat. */
export async function removeDevice(warga: AuthWarga, token: string) {
  await prisma.wargaDevice.deleteMany({ where: { token, accountId: warga.accountId } });
}

export async function listNotifications(warga: AuthWarga, page: number, pageSize: number) {
  if (warga.householdLocked) return { data: [], meta: { page, pageSize, total: 0, unread: 0 } };
  const where = await visibleNotificationsWhere(warga);
  const [rows, total, unread] = await prisma.$transaction([
    prisma.wargaNotification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.wargaNotification.count({ where }),
    prisma.wargaNotification.count({ where: { ...where, readAt: null } }),
  ]);
  return {
    data: rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, refId: n.refId, read: Boolean(n.readAt), createdAt: n.createdAt })),
    meta: { page, pageSize, total, unread },
  };
}

/** Tandai dibaca: `ids` tertentu, atau semua bila `ids` tidak dikirim. */
export async function markNotificationsRead(warga: AuthWarga, ids?: string[]) {
  if (warga.householdLocked) return { updated: 0, unread: 0 };
  const visible = await visibleNotificationsWhere(warga);
  const { count } = await prisma.wargaNotification.updateMany({
    where: { ...visible, readAt: null, ...(ids && { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
  const unread = await prisma.wargaNotification.count({ where: { ...visible, readAt: null } });
  return { updated: count, unread };
}

/** Notifikasi yang terlihat warga: milik KK-nya sejak akun ini dibuat (notifikasi KK sebelum diklaim tidak ditampilkan). */
export async function visibleNotificationsWhere(warga: AuthWarga) {
  const account = await prisma.wargaAccount.findUnique({ where: { id: warga.accountId }, select: { createdAt: true } });
  return { householdId: warga.householdId, createdAt: { gte: account?.createdAt ?? new Date(0) } };
}
