import type { ComplaintStatus, ComplaintType, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import type { AuthWarga } from "@/lib/auth/warga";
import type { UploadedFile } from "@/lib/upload";
import { COMPLAINT_CATEGORIES, COMPLAINT_TYPES, isFeedback, type createComplaintSchema } from "./complaint.schema";
import { complaintCode, readPhoto, removePhotos, storePhotos, type PhotoOut } from "./complaint.service";
import { fireAndForget, notifyStaff, rtStaffWithPermission } from "@/modules/notifications/staff-notification.service";

// Pengaduan dari aplikasi warga: kirim, pantau status & tanggapan pengurus.

const STATUS_LABEL: Record<ComplaintStatus, string> = {
  NEW: "Terkirim",
  IN_PROGRESS: "Sedang diproses",
  DONE: "Selesai",
  REJECTED: "Ditolak",
};

const include = {
  events: { orderBy: { createdAt: "asc" }, select: { action: true, note: true, photoKeys: true, createdAt: true } },
} satisfies Prisma.ComplaintInclude;
type Row = Prisma.ComplaintGetPayload<{ include: typeof include }>;

const photoId = (key: string) => key.split("/")[1];

function view(c: Row) {
  // Nama pengurus tidak ditampilkan ke warga; cukup tanggapan & waktunya.
  return {
    id: c.id,
    code: complaintCode(c.code),
    type: c.type,
    typeLabel: COMPLAINT_TYPES[c.type],
    category: c.category,
    categoryLabel: COMPLAINT_CATEGORIES[c.category],
    title: c.title,
    description: c.description,
    location: c.location,
    status: c.status,
    statusLabel: isFeedback(c.type) && c.status === "DONE" ? "Ditanggapi" : STATUS_LABEL[c.status],
    photos: (c.events.find((e) => e.action === "SUBMIT")?.photoKeys ?? []).map(photoId),
    events: c.events.map((e) => ({
      action: e.action,
      note: e.note,
      photos: e.action === "SUBMIT" ? [] : e.photoKeys.map(photoId),
      at: e.createdAt,
    })),
    createdAt: c.createdAt,
    closedAt: c.closedAt,
  };
}

export async function listMyComplaints(warga: AuthWarga, page = 1, pageSize = 20, type?: ComplaintType) {
  const where = { householdId: warga.householdId, ...(type && { type }) };
  const [rows, total] = await prisma.$transaction([
    prisma.complaint.findMany({ where, include, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.complaint.count({ where }),
  ]);
  return { data: rows.map(view), meta: { page, pageSize, total } };
}

export async function getMyComplaint(warga: AuthWarga, id: string) {
  const c = await prisma.complaint.findFirst({ where: { id, householdId: warga.householdId }, include });
  if (!c) throw errors.notFound("Pengaduan tidak ditemukan.");
  return view(c);
}

export async function myComplaintPhoto(warga: AuthWarga, id: string, photo: string): Promise<PhotoOut> {
  const c = await prisma.complaint.findFirst({ where: { id, householdId: warga.householdId }, select: { id: true } });
  if (!c) throw errors.notFound("Pengaduan tidak ditemukan.");
  return readPhoto(id, photo);
}

/** Pengaduan masuk ke RT tempat keluarga terdaftar. */
export async function submitComplaint(warga: AuthWarga, input: z.output<typeof createComplaintSchema>, files: UploadedFile[], actor: Actor) {
  const photos = await storePhotos(files);
  try {
    const created = await prisma.$transaction(async (tx) => {
      const c = await tx.complaint.create({ data: { ...input, rtId: warga.rtId, householdId: warga.householdId } });
      await tx.complaintEvent.create({ data: { complaintId: c.id, action: "SUBMIT", photoKeys: photos } });
      await audit(actor, "COMPLAINT_SUBMIT", "complaint", c.id, { category: c.category }, tx);
      return tx.complaint.findUniqueOrThrow({ where: { id: c.id }, include });
    });
    fireAndForget(async () =>
      notifyStaff(await rtStaffWithPermission(warga.rtId, "complaint.handle"), {
        type: "COMPLAINT_NEW",
        title: created.type === "REPORT" ? "Laporan warga baru" : `${COMPLAINT_TYPES[created.type]} baru dari warga`,
        body: created.title,
        refId: created.id,
      }),
    );
    return view(created);
  } catch (e) {
    await removePhotos(photos);
    throw e;
  }
}
