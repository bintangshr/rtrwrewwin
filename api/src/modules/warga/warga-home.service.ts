import { prisma } from "@/lib/prisma";
import type { AuthWarga } from "@/lib/auth/warga";
import { householdCompleteness } from "@/modules/households/household.service";
import { visibleNotificationsWhere } from "@/modules/notifications/notification.service";
import { currentRw } from "@/modules/settings/rw-profile.service";

// Data untuk layar beranda & kontak di aplikasi warga.

const POSITION_LABEL = { KETUA: "Ketua RT", SEKRETARIS: "Sekretaris RT", BENDAHARA: "Bendahara RT", STAF: "Staf RT", KEAMANAN: "PIC Keamanan" } as const;

/** Ringkasan beranda dalam satu permintaan: data KK, surat, pengaduan, pengumuman, notifikasi. */
export async function wargaHome(warga: AuthWarga) {
  const notifWhere = await visibleNotificationsWhere(warga);
  const h = await prisma.household.findUniqueOrThrow({
    where: { id: warga.householdId },
    select: { id: true, headName: true, houseNo: true, rt: { select: { code: true } } },
  });
  const registration = { status: warga.approval, householdLocked: warga.householdLocked };
  // Data KK dari pengurus belum boleh dibuka pendaftar yang belum disetujui (lihat AuthWarga.householdLocked).
  if (warga.householdLocked) {
    return {
      registration,
      household: { name: null, rt: h.rt.code, houseNo: null, complete: false, missing: [] },
      letters: null,
      complaints: null,
      announcements: null,
      notifications: { unread: 0 },
    };
  }
  // Pendaftaran belum disetujui RT: hanya kelengkapan data & notifikasi (fitur lain belum bisa dipakai).
  if (warga.approval !== "APPROVED") {
    const [completeness, notificationsUnread] = await Promise.all([
      householdCompleteness(h.id),
      prisma.wargaNotification.count({ where: { ...notifWhere, readAt: null } }),
    ]);
    return {
      registration,
      household: { name: h.headName, rt: h.rt.code, houseNo: h.houseNo, complete: completeness.complete, missing: completeness.missing },
      letters: null,
      complaints: null,
      announcements: null,
      notifications: { unread: notificationsUnread },
    };
  }
  const announcementWhere = { deletedAt: null, OR: [{ targetAll: true }, { targets: { some: { rtId: warga.rtId } } }] };
  const [completeness, letters, complaintsOpen, announcementsUnread, notificationsUnread] = await Promise.all([
    householdCompleteness(h.id),
    prisma.letterRequest.groupBy({ by: ["status"], where: { householdId: h.id }, _count: { _all: true } }),
    prisma.complaint.count({ where: { householdId: h.id, status: { in: ["NEW", "IN_PROGRESS"] } } }),
    prisma.announcement.count({ where: { ...announcementWhere, reads: { none: { householdId: h.id } } } }),
    prisma.wargaNotification.count({ where: { ...notifWhere, readAt: null } }),
  ]);
  const letterCount = (statuses: string[]) => letters.filter((l) => statuses.includes(l.status)).reduce((s, l) => s + l._count._all, 0);

  return {
    registration,
    household: { name: h.headName, rt: h.rt.code, houseNo: h.houseNo, complete: completeness.complete, missing: completeness.missing },
    letters: { inProgress: letterCount(["WAIT_RT", "WAIT_RW"]), needFix: letterCount(["REVISION_CITIZEN"]), done: letterCount(["SIGNED"]) },
    complaints: { open: complaintsOpen },
    announcements: { unread: announcementsUnread },
    notifications: { unread: notificationsUnread },
  };
}

/** Info RT/RW & kontak pengurus aktif RT keluarga ini (untuk tombol "Hubungi pengurus"). */
export async function wargaRtInfo(warga: AuthWarga) {
  const [rt, rw] = await Promise.all([
    prisma.rt.findUniqueOrThrow({
      where: { id: warga.rtId },
      select: {
        code: true,
        name: true,
        users: {
          where: { role: "RT_ADMIN", active: true, deletedAt: null },
          select: { name: true, phone: true, position: true, title: true },
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        },
      },
    }),
    currentRw(),
  ]);
  return {
    rt: { code: rt.code, name: rt.name },
    rw: { name: rw.name, kelurahan: rw.kelurahan, kecamatan: rw.kecamatan, kota: rw.kota, address: rw.address, phone: rw.phone, email: rw.email },
    officers: rt.users.map((u) => ({
      position: u.position,
      label: u.position === "STAF" && u.title ? u.title : POSITION_LABEL[u.position ?? "STAF"],
      name: u.name,
      phone: u.phone,
      whatsappUrl: `https://wa.me/${u.phone.replace(/\D/g, "")}`,
    })),
  };
}
