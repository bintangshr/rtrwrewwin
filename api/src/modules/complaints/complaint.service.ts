import type { ComplaintAction, ComplaintStatus, ComplaintType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { cleanImage, PHOTO_RULES } from "@/lib/image";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import type { UploadedFile } from "@/lib/upload";
import { assertNotOwnHousehold, type AuthUser } from "@/lib/rbac";
import { notifyHousehold } from "@/modules/notifications/notification.service";
import { COMPLAINT_CATEGORIES, COMPLAINT_STATUSES, COMPLAINT_TYPES, isFeedback, type ListComplaintsQuery } from "./complaint.schema";

// Pengaduan warga (sisi pengurus).
// Alur: NEW → (Proses) → IN_PROGRESS → (Selesai | Ditolak). Selesai/Ditolak juga boleh langsung dari NEW.
//  • Ditangani pengurus RT terlapor yang punya izin "Tanggapi pengaduan"; Admin RW hanya melihat.
//  • Setiap perubahan status memeriksa `version` dan dicatat di complaint_events.

export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = PHOTO_RULES.maxBytes;

export const complaintCode = (code: number) => `PGD-${String(code).padStart(4, "0")}`;

/** Foto disimpan sebagai key "complaint/<uuid>"; ke luar hanya UUID-nya yang dikirim. */
const photoId = (key: string) => key.split("/")[1];

export type PhotoOut = { buffer: Buffer; type: string };

// ───────────── Hak akses ─────────────

function assertCanAccess(user: AuthUser) {
  if (user.role === "RT_ADMIN" && !user.permissions.has("complaint.handle")) {
    throw errors.forbidden("Anda tidak memiliki izin untuk menangani pengaduan.");
  }
}

const scopeWhere = (user: AuthUser): Prisma.ComplaintWhereInput => (user.role === "RT_ADMIN" ? { rtId: user.rtId! } : {});

function abilities(user: AuthUser, c: { status: ComplaintStatus; rtId: string; type: ComplaintType }) {
  const handler = user.role === "RT_ADMIN" && c.rtId === user.rtId && user.permissions.has("complaint.handle");
  const open = c.status === "NEW" || c.status === "IN_PROGRESS";
  // Kritik & saran langsung ditanggapi (Baru → Selesai), tanpa tahap "diproses".
  return { canProcess: handler && c.status === "NEW" && !isFeedback(c.type), canResolve: handler && open, canReject: handler && open };
}

// ───────────── Bentuk response ─────────────

const listInclude = {
  household: { select: { id: true, headName: true } },
  rt: { select: { id: true, code: true } },
  events: { where: { action: "SUBMIT" }, select: { photoKeys: true }, take: 1 },
} satisfies Prisma.ComplaintInclude;
type ListRow = Prisma.ComplaintGetPayload<{ include: typeof listInclude }>;

function listItem(user: AuthUser, c: ListRow) {
  return {
    id: c.id,
    code: complaintCode(c.code),
    title: c.title,
    type: c.type,
    typeLabel: COMPLAINT_TYPES[c.type],
    category: c.category,
    categoryLabel: COMPLAINT_CATEGORIES[c.category],
    status: c.status,
    rt: c.rt,
    reporter: { householdId: c.household.id, name: c.household.headName },
    photoCount: c.events[0]?.photoKeys.length ?? 0,
    needsAction: abilities(user, c).canResolve,
    createdAt: c.createdAt,
    closedAt: c.closedAt,
    version: c.version,
  };
}

// ───────────── Baca ─────────────

export async function listComplaints(user: AuthUser, query: ListComplaintsQuery) {
  assertCanAccess(user);
  // Filter selain status dipakai juga untuk hitungan per status (tab filter).
  const base: Prisma.ComplaintWhereInput[] = [scopeWhere(user)];
  if (user.role === "RW_ADMIN" && query.rtId) base.push({ rtId: query.rtId });
  if (query.category) base.push({ category: query.category });
  if (query.type) base.push({ type: query.type });
  if (query.q) {
    const code = Number(query.q.replace(/^PGD-?/i, ""));
    base.push({
      OR: [
        { title: { contains: query.q, mode: "insensitive" } },
        { household: { headName: { contains: query.q, mode: "insensitive" } } },
        ...(Number.isInteger(code) && code > 0 ? [{ code }] : []),
      ],
    });
  }
  const where: Prisma.ComplaintWhereInput = { AND: [...base, ...(query.status ? [{ status: query.status }] : [])] };

  const [rows, total, groups] = await prisma.$transaction([
    prisma.complaint.findMany({
      where,
      include: listInclude,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.complaint.count({ where }),
    prisma.complaint.groupBy({ by: ["status"], where: { AND: base }, _count: { _all: true }, orderBy: { status: "asc" } }),
  ]);
  const counts = Object.fromEntries(COMPLAINT_STATUSES.map((s) => [s, 0])) as Record<ComplaintStatus, number>;
  for (const g of groups) counts[g.status] = (g._count as { _all: number })._all;

  return { data: rows.map((r) => listItem(user, r)), meta: { page: query.page, pageSize: query.pageSize, total, counts } };
}

export async function getComplaint(user: AuthUser, id: string) {
  assertCanAccess(user);
  const c = await prisma.complaint.findFirst({
    where: { id, ...scopeWhere(user) },
    include: {
      ...listInclude,
      household: { select: { id: true, headName: true, phone: true, houseNo: true, street: true, deletedAt: true } },
      events: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true } } } },
    },
  });
  if (!c) throw errors.notFound("Pengaduan tidak ditemukan.");
  const submit = c.events.find((e) => e.action === "SUBMIT");

  return {
    ...listItem(user, { ...c, events: submit ? [submit] : [] }),
    description: c.description,
    location: c.location,
    reporter: {
      householdId: c.household.id,
      name: c.household.headName,
      // Data warga yang sudah dihapus tidak lagi menampilkan kontak.
      phone: c.household.deletedAt ? null : c.household.phone,
      address: [c.household.street, c.household.houseNo && `No. ${c.household.houseNo}`].filter(Boolean).join(" ") || null,
    },
    photos: (submit?.photoKeys ?? []).map(photoId),
    events: c.events.map((e) => ({
      action: e.action,
      note: e.note,
      photos: e.action === "SUBMIT" ? [] : e.photoKeys.map(photoId),
      at: e.createdAt,
      actor: e.actor ? e.actor.name : "Warga (pelapor)",
    })),
    ...abilities(user, c),
  };
}

/** Foto pelapor atau bukti penanganan; hanya yang tercatat di riwayat pengaduan ini. */
export async function readComplaintPhoto(user: AuthUser, id: string, photo: string): Promise<PhotoOut> {
  assertCanAccess(user);
  const c = await prisma.complaint.findFirst({ where: { id, ...scopeWhere(user) }, select: { id: true } });
  if (!c) throw errors.notFound("Pengaduan tidak ditemukan.");
  return readPhoto(id, photo);
}

export async function readPhoto(complaintId: string, photo: string): Promise<PhotoOut> {
  const key = `complaint/${photo}`;
  const owner = await prisma.complaintEvent.findFirst({ where: { complaintId, photoKeys: { has: key } }, select: { id: true } });
  if (!owner) throw errors.notFound("Foto tidak ditemukan.");
  const img = await getPrivateFile(key);
  return { buffer: img, type: img[0] === 0x89 ? "image/png" : "image/jpeg" };
}

// ───────────── Foto ─────────────

/** Simpan foto JPG/PNG (jenis dicek dari isi file, metadata dibuang). Gagal di tengah → semua dibersihkan. */
export async function storePhotos(files: UploadedFile[]): Promise<string[]> {
  const keys: string[] = [];
  try {
    for (const f of files) {
      let img;
      try {
        img = cleanImage(f.buffer, PHOTO_RULES);
      } catch {
        throw new ApiError(422, "INVALID_PHOTO", `Foto "${f.name.replace(/^.*[\\/]/, "").slice(0, 80)}" harus berupa JPG atau PNG.`);
      }
      keys.push(await putPrivateFile("complaint", img.buffer));
    }
    return keys;
  } catch (e) {
    await removePhotos(keys);
    throw e;
  }
}

export async function removePhotos(keys: string[]) {
  for (const k of keys) await deletePrivateFile(k);
}

// ───────────── Tindakan ─────────────

async function act(
  user: AuthUser,
  id: string,
  version: number,
  opts: { action: ComplaintAction; to: ComplaintStatus; from: ComplaintStatus[]; note?: string; photos?: string[] },
  actor: Actor,
) {
  assertCanAccess(user);
  const c = await prisma.complaint.findFirst({ where: { id, ...scopeWhere(user) }, select: { id: true, rtId: true, status: true, householdId: true, type: true } });
  if (!c) throw errors.notFound("Pengaduan tidak ditemukan.");
  assertNotOwnHousehold(user, c.householdId);
  if (user.role !== "RT_ADMIN") {
    throw errors.forbidden("Penanganan pengaduan dilakukan oleh pengurus RT terkait. Admin RW hanya dapat melihat.");
  }
  const can = abilities(user, c);
  const allowed = opts.action === "PROCESS" ? can.canProcess : opts.action === "RESOLVE" ? can.canResolve : can.canReject;
  if (!allowed) throw new ApiError(422, "INVALID_STATUS", "Status pengaduan ini tidak bisa diubah dengan aksi tersebut.");

  const closing = opts.to === "DONE" || opts.to === "REJECTED";
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.complaint.updateMany({
      where: { id, version, status: { in: opts.from } },
      data: { status: opts.to, version: { increment: 1 }, ...(closing && { closedAt: new Date() }) },
    });
    if (count === 0) throw errors.conflict("Pengaduan sudah diproses atau berubah. Muat ulang halaman lalu coba lagi.");
    await tx.complaintEvent.create({ data: { complaintId: id, actorId: user.id, action: opts.action, note: opts.note, photoKeys: opts.photos ?? [] } });
    await audit(actor, `COMPLAINT_${opts.action}`, "complaint", id, { status: opts.to }, tx);
  });
  const result = await getComplaint(user, id);
  const kind = COMPLAINT_TYPES[result.type as ComplaintType];
  const title = isFeedback(result.type as ComplaintType)
    ? { PROCESS: `${kind} diproses`, RESOLVE: `${kind} Anda ditanggapi`, REJECT: `${kind} ditolak`, SUBMIT: kind }[opts.action]
    : { PROCESS: "Pengaduan sedang diproses", RESOLVE: "Pengaduan selesai", REJECT: "Pengaduan ditolak", SUBMIT: "Pengaduan" }[opts.action];
  await notifyHousehold(result.reporter.householdId, {
    type: "COMPLAINT",
    title,
    body: `${result.title}${opts.note ? ` — ${opts.note}` : ""}`,
    refId: id,
  });
  return result;
}

export const processComplaint = (user: AuthUser, id: string, version: number, note: string | undefined, actor: Actor) =>
  act(user, id, version, { action: "PROCESS", from: ["NEW"], to: "IN_PROGRESS", note }, actor);

export const rejectComplaint = (user: AuthUser, id: string, version: number, note: string, actor: Actor) =>
  act(user, id, version, { action: "REJECT", from: ["NEW", "IN_PROGRESS"], to: "REJECTED", note }, actor);

/** Tandai selesai dengan catatan wajib & foto bukti opsional (maks. 3). */
export async function resolveComplaint(user: AuthUser, id: string, version: number, note: string, files: UploadedFile[], actor: Actor) {
  assertCanAccess(user);
  // Periksa izin & status dulu agar foto tidak tersimpan sia-sia.
  const c = await prisma.complaint.findFirst({ where: { id, ...scopeWhere(user) }, select: { rtId: true, status: true, householdId: true, type: true } });
  if (c) assertNotOwnHousehold(user, c.householdId);
  if (c && user.role === "RT_ADMIN" && !abilities(user, c).canResolve) {
    throw new ApiError(422, "INVALID_STATUS", "Status pengaduan ini tidak bisa diubah dengan aksi tersebut.");
  }
  const photos = c && user.role === "RT_ADMIN" ? await storePhotos(files) : [];
  try {
    return await act(user, id, version, { action: "RESOLVE", from: ["NEW", "IN_PROGRESS"], to: "DONE", note, photos }, actor);
  } catch (e) {
    await removePhotos(photos);
    throw e;
  }
}
