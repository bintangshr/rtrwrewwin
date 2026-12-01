import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import type { AuthWarga } from "@/lib/auth/warga";
import { readImage } from "./announcement.service";
import { ANNOUNCEMENT_CATEGORIES } from "./announcement.schema";
import type { AnnouncementCategory } from "@prisma/client";

// Pengumuman di aplikasi warga: hanya yang ditujukan ke RT keluarga ini. Membuka detail = tandai sudah dibaca.

const visibleWhere = (warga: AuthWarga): Prisma.AnnouncementWhereInput => ({
  deletedAt: null,
  OR: [{ targetAll: true }, { targets: { some: { rtId: warga.rtId } } }],
});

const select = (warga: AuthWarga) =>
  ({
    id: true,
    title: true,
    body: true,
    category: true,
    imageKey: true,
    publishedAt: true,
    editedAt: true,
    authorRt: { select: { code: true } },
    reads: { where: { householdId: warga.householdId }, select: { readAt: true } },
  }) satisfies Prisma.AnnouncementSelect;
type Row = Prisma.AnnouncementGetPayload<{ select: ReturnType<typeof select> }>;

function view(a: Row) {
  return {
    id: a.id,
    title: a.title,
    body: a.body,
    category: a.category,
    categoryLabel: ANNOUNCEMENT_CATEGORIES[a.category],
    from: a.authorRt ? a.authorRt.code : "RW",
    hasImage: Boolean(a.imageKey),
    publishedAt: a.publishedAt,
    editedAt: a.editedAt,
    read: a.reads.length > 0,
  };
}

export async function listMyAnnouncements(warga: AuthWarga, page: number, pageSize: number, category?: AnnouncementCategory) {
  const where = { ...visibleWhere(warga), ...(category && { category }) };
  const [rows, total, unread] = await prisma.$transaction([
    prisma.announcement.findMany({ where, select: select(warga), orderBy: { publishedAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.announcement.count({ where }),
    prisma.announcement.count({ where: { ...where, reads: { none: { householdId: warga.householdId } } } }),
  ]);
  return { data: rows.map(view), meta: { page, pageSize, total, unread } };
}

export async function readMyAnnouncement(warga: AuthWarga, id: string) {
  const a = await prisma.announcement.findFirst({ where: { id, ...visibleWhere(warga) }, select: select(warga) });
  if (!a) throw errors.notFound("Pengumuman tidak ditemukan.");
  if (!a.reads.length) {
    // Dicatat sekali per KK; aman bila dua perangkat membuka bersamaan.
    await prisma.announcementRead.createMany({ data: [{ announcementId: id, householdId: warga.householdId }], skipDuplicates: true });
  }
  return { ...view(a), read: true };
}

export async function myAnnouncementImage(warga: AuthWarga, id: string) {
  const a = await prisma.announcement.findFirst({ where: { id, ...visibleWhere(warga) }, select: { imageKey: true } });
  if (!a?.imageKey) throw errors.notFound("Gambar tidak ditemukan.");
  return readImage(a.imageKey);
}
