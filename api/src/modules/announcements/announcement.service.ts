import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { cleanImage, PHOTO_RULES } from "@/lib/image";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import type { AuthUser } from "@/lib/rbac";
import { activeHouseholdIds, notifyHouseholds } from "@/modules/notifications/notification.service";
import { ANNOUNCEMENT_CATEGORIES, type CreateAnnouncementInput, type ListAnnouncementsQuery, type UpdateAnnouncementInput } from "./announcement.schema";
import { recognizedHousehold } from "@/modules/households/household.scope";

// Pengumuman (sisi pengurus).
//  • Admin RW mengirim ke semua RT atau RT terpilih; Admin RT dengan izin "Kirim pengumuman RT" hanya ke RT-nya sendiri.
//  • Admin RW melihat semua pengumuman; Admin RT melihat pengumuman RT-nya + pengumuman RW yang ditujukan ke RT-nya.
//  • Judul, isi & gambar bisa diubah pembuatnya; penerima tetap. Admin RW juga boleh menghapus pengumuman RT.

export const MAX_IMAGE_BYTES = PHOTO_RULES.maxBytes;

const include = {
  author: { select: { name: true } },
  authorRt: { select: { id: true, code: true } },
  targets: { select: { rt: { select: { id: true, code: true } } } },
  _count: { select: { reads: true } },
} satisfies Prisma.AnnouncementInclude;
type Row = Prisma.AnnouncementGetPayload<{ include: typeof include }>;

// ───────────── Hak akses ─────────────

/** Pengumuman yang boleh dilihat pengguna ini. */
function visibleWhere(user: AuthUser): Prisma.AnnouncementWhereInput {
  if (user.role === "RW_ADMIN") return { deletedAt: null };
  return {
    deletedAt: null,
    OR: [{ authorRtId: user.rtId! }, { authorRtId: null, OR: [{ targetAll: true }, { targets: { some: { rtId: user.rtId! } } }] }],
  };
}

const canSendRt = (user: AuthUser) => user.role === "RT_ADMIN" && user.permissions.has("announcement.send_rt");

function abilities(user: AuthUser, a: { authorRtId: string | null }) {
  const canEdit = a.authorRtId === null ? user.role === "RW_ADMIN" : canSendRt(user) && a.authorRtId === user.rtId;
  // Admin RW boleh menurunkan pengumuman RT (moderasi), tetapi tidak mengubah isinya.
  return { canEdit, canDelete: canEdit || user.role === "RW_ADMIN" };
}

// ───────────── Penerima ─────────────

/** Jumlah KK aktif per RT (dipakai untuk perkiraan penerima). */
async function householdsPerRt() {
  const groups = await prisma.household.groupBy({ by: ["rtId"], where: { deletedAt: null, status: "ACTIVE", AND: [recognizedHousehold] }, _count: { _all: true } });
  return new Map(groups.map((g) => [g.rtId, g._count._all]));
}

async function activeRtIds() {
  return (await prisma.rt.findMany({ where: { deletedAt: null }, select: { id: true } })).map((r) => r.id);
}

/** Perkiraan jumlah KK penerima sebelum diterbitkan. */
export async function estimateReach(user: AuthUser, input: { targetAll?: boolean; rtIds?: string[] }) {
  const rtIds = await resolveTargets(user, input);
  const perRt = await householdsPerRt();
  const all = rtIds === "all" ? await activeRtIds() : rtIds;
  return { rts: all.length, households: all.reduce((s, id) => s + (perRt.get(id) ?? 0), 0) };
}

/** Admin RT selalu ke RT-nya; Admin RW ke semua RT atau RT terpilih (harus RT aktif). */
async function resolveTargets(user: AuthUser, input: { targetAll?: boolean; rtIds?: string[] }): Promise<"all" | string[]> {
  if (user.role === "RT_ADMIN") return [user.rtId!];
  if (input.targetAll) return "all";
  const ids = input.rtIds ?? [];
  if (!ids.length) throw new ApiError(422, "TARGET_REQUIRED", "Pilih penerima: semua RT atau minimal satu RT.");
  const found = await prisma.rt.count({ where: { id: { in: ids }, deletedAt: null } });
  if (found !== ids.length) throw new ApiError(422, "INVALID_TARGET", "Ada RT penerima yang tidak ditemukan.");
  return ids;
}

// ───────────── Bentuk response ─────────────

function view(user: AuthUser, a: Row, perRt: Map<string, number>, allRtIds: string[]) {
  const targetIds = a.targetAll ? allRtIds : a.targets.map((t) => t.rt.id);
  return {
    id: a.id,
    title: a.title,
    body: a.body,
    category: a.category,
    categoryLabel: ANNOUNCEMENT_CATEGORIES[a.category],
    from: a.authorRt ? { type: "RT" as const, rt: a.authorRt } : { type: "RW" as const, rt: null },
    targets: { all: a.targetAll, rts: a.targetAll ? [] : a.targets.map((t) => t.rt).sort((x, y) => x.code.localeCompare(y.code)) },
    author: a.author.name,
    hasImage: Boolean(a.imageKey),
    readCount: a._count.reads,
    recipientCount: targetIds.reduce((s, id) => s + (perRt.get(id) ?? 0), 0),
    publishedAt: a.publishedAt,
    editedAt: a.editedAt,
    version: a.version,
    ...abilities(user, a),
  };
}

async function viewOne(user: AuthUser, id: string) {
  const a = await prisma.announcement.findFirst({ where: { id, ...visibleWhere(user) }, include });
  if (!a) throw errors.notFound("Pengumuman tidak ditemukan.");
  const [perRt, allRtIds] = await Promise.all([householdsPerRt(), activeRtIds()]);
  return view(user, a, perRt, allRtIds);
}

// ───────────── Baca ─────────────

export async function listAnnouncements(user: AuthUser, query: ListAnnouncementsQuery) {
  const and: Prisma.AnnouncementWhereInput[] = [visibleWhere(user)];
  if (query.from === "RW") and.push({ authorRtId: null });
  if (query.from === "RT") and.push({ authorRtId: { not: null } });
  if (user.role === "RW_ADMIN" && query.rtId) and.push({ authorRtId: query.rtId });
  if (query.category) and.push({ category: query.category });
  if (query.q) and.push({ OR: [{ title: { contains: query.q, mode: "insensitive" } }, { body: { contains: query.q, mode: "insensitive" } }] });
  const where: Prisma.AnnouncementWhereInput = { AND: and };

  const [rows, total, perRt, allRtIds] = await Promise.all([
    prisma.announcement.findMany({ where, include, orderBy: { publishedAt: "desc" }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.announcement.count({ where }),
    householdsPerRt(),
    activeRtIds(),
  ]);
  return {
    data: rows.map((r) => view(user, r, perRt, allRtIds)),
    meta: { page: query.page, pageSize: query.pageSize, total, canSend: user.role === "RW_ADMIN" || canSendRt(user) },
  };
}

export const getAnnouncement = viewOne;

export async function announcementImage(user: AuthUser, id: string) {
  const a = await prisma.announcement.findFirst({ where: { id, ...visibleWhere(user) }, select: { imageKey: true } });
  if (!a?.imageKey) throw errors.notFound("Gambar tidak ditemukan.");
  return readImage(a.imageKey);
}

export async function readImage(key: string) {
  const buffer = await getPrivateFile(key);
  return { buffer, type: buffer[0] === 0x89 ? "image/png" : "image/jpeg" };
}

// ───────────── Tulis ─────────────

function assertCanSend(user: AuthUser) {
  if (user.role !== "RW_ADMIN" && !canSendRt(user)) throw errors.forbidden("Anda tidak memiliki izin untuk mengirim pengumuman.");
}

async function storeImage(file: UploadedFile | null) {
  if (!file) return null;
  return putPrivateFile("announcement", cleanImage(file.buffer, PHOTO_RULES).buffer);
}

export async function createAnnouncement(user: AuthUser, input: CreateAnnouncementInput, image: UploadedFile | null, actor: Actor) {
  assertCanSend(user);
  const targets = await resolveTargets(user, input);
  const imageKey = await storeImage(image);
  try {
    const id = await prisma.$transaction(async (tx) => {
      const a = await tx.announcement.create({
        data: {
          authorId: user.id,
          authorRtId: user.role === "RT_ADMIN" ? user.rtId : null,
          title: input.title,
          body: input.body,
          category: input.category,
          imageKey,
          targetAll: targets === "all",
          ...(targets !== "all" && { targets: { create: targets.map((rtId) => ({ rtId })) } }),
        },
      });
      await audit(actor, "ANNOUNCEMENT_PUBLISH", "announcement", a.id, { title: a.title, targets: targets === "all" ? "ALL" : targets.length }, tx);
      return a.id;
    });
    const result = await viewOne(user, id);
    // Notifikasi ke semua KK aktif di RT tujuan (kotak notifikasi + push).
    await notifyHouseholds(await activeHouseholdIds(targets), {
      type: "ANNOUNCEMENT",
      title: `Pengumuman ${result.from.type === "RW" ? "RW" : result.from.rt.code}`,
      body: input.title,
      refId: id,
    });
    return result;
  } catch (e) {
    if (imageKey) await deletePrivateFile(imageKey);
    throw e;
  }
}

async function loadEditable(user: AuthUser, id: string, need: "canEdit" | "canDelete") {
  const a = await prisma.announcement.findFirst({ where: { id, ...visibleWhere(user) } });
  if (!a) throw errors.notFound("Pengumuman tidak ditemukan.");
  if (!abilities(user, a)[need]) {
    throw errors.forbidden(need === "canEdit" ? "Hanya pembuat pengumuman yang dapat mengubahnya." : "Anda tidak dapat menghapus pengumuman ini.");
  }
  return a;
}

export async function updateAnnouncement(user: AuthUser, id: string, input: UpdateAnnouncementInput, image: UploadedFile | null, actor: Actor) {
  const current = await loadEditable(user, id, "canEdit");
  const newKey = await storeImage(image);
  const replaceImage = Boolean(newKey) || input.removeImage === true;
  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.announcement.updateMany({
        where: { id, version: input.version, deletedAt: null },
        data: {
          ...(input.title !== undefined && { title: input.title }),
          ...(input.body !== undefined && { body: input.body }),
          ...(input.category !== undefined && { category: input.category }),
          ...(replaceImage && { imageKey: newKey }),
          editedAt: new Date(),
          version: { increment: 1 },
        },
      });
      if (count === 0) throw errors.conflict("Pengumuman sudah diubah orang lain. Muat ulang lalu coba lagi.");
      await audit(actor, "ANNOUNCEMENT_UPDATE", "announcement", id, { image: replaceImage ? (newKey ? "replaced" : "removed") : "kept" }, tx);
    });
  } catch (e) {
    if (newKey) await deletePrivateFile(newKey);
    throw e;
  }
  if (replaceImage && current.imageKey) await deletePrivateFile(current.imageKey);
  return viewOne(user, id);
}

export async function deleteAnnouncement(user: AuthUser, id: string, actor: Actor) {
  const a = await loadEditable(user, id, "canDelete");
  await prisma.$transaction(async (tx) => {
    await tx.announcement.update({ where: { id }, data: { deletedAt: new Date(), imageKey: null } });
    await audit(actor, "ANNOUNCEMENT_DELETE", "announcement", id, { title: a.title, moderated: a.authorRtId !== null && user.role === "RW_ADMIN" }, tx);
  });
  if (a.imageKey) await deletePrivateFile(a.imageKey);
}
