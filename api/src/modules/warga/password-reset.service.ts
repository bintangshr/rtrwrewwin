import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { requireHouseholdManager, rtScope, type AuthUser } from "@/lib/rbac";
import { normalizePhone } from "@/lib/validation";
import { fireAndForget, notifyStaff, rtManagerIds, rwStaffIds } from "@/modules/notifications/staff-notification.service";

// "Lupa password" aplikasi warga: warga mengirim No. HP → permintaan tampil di dashboard pengurus RT →
// pengurus mereset password (fitur reset yang sudah ada) → permintaan otomatis selesai.
// Respons ke warga SELALU sama agar endpoint tidak bisa dipakai menebak nomor yang terdaftar.

export const FORGOT_PASSWORD_MESSAGE =
  "Jika nomor terdaftar, permintaan reset password sudah diteruskan ke pengurus RT Anda. Pengurus akan memberikan password baru — hubungi pengurus RT bila perlu.";

/** Dedup: satu permintaan terbuka per KK per 24 jam. */
const DEDUP_MS = 24 * 3600 * 1000;

export async function requestPasswordReset(rawPhone: string, actor: Actor) {
  let phone: string;
  try {
    phone = normalizePhone(rawPhone);
  } catch {
    return; // format salah → tetap respons umum
  }
  const h = await prisma.household.findFirst({
    where: { phone, deletedAt: null, status: "ACTIVE", account: { isNot: null } },
    select: { id: true, rtId: true, headName: true, rt: { select: { code: true } } },
  });
  if (!h) return;
  const recent = await prisma.passwordResetRequest.findFirst({
    where: { householdId: h.id, status: "PENDING", createdAt: { gt: new Date(Date.now() - DEDUP_MS) } },
    select: { id: true },
  });
  if (recent) return;
  const r = await prisma.passwordResetRequest.create({ data: { householdId: h.id, rtId: h.rtId, ip: actor.ip } });
  await audit(actor, "WARGA_PASSWORD_RESET_REQUEST", "household", h.id, { requestId: r.id });
  // Pengurus yang bisa mereset (Ketua & Sekretaris RT, Ketua RW) langsung diberi tahu di aplikasi.
  fireAndForget(async () =>
    notifyStaff([...(await rtManagerIds(h.rtId)), ...(await rwStaffIds(["FULL"]))], {
      type: "PASSWORD_RESET_REQUEST",
      title: "Permintaan reset password",
      body: `${h.headName} (${h.rt.code}) lupa password aplikasi dan menunggu password baru.`,
      refId: h.id,
    }),
  );
}

// ───────────── Pengurus ─────────────

export async function listResetRequests(user: AuthUser, status: "PENDING" | "DONE" | "DISMISSED" = "PENDING") {
  const where: Prisma.PasswordResetRequestWhereInput = { ...rtScope(user), status, household: { deletedAt: null } };
  const rows = await prisma.passwordResetRequest.findMany({
    where,
    include: {
      household: { select: { id: true, headName: true, phone: true, houseNo: true } },
      rt: { select: { code: true } },
      handledBy: { select: { name: true } },
    },
    orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
    take: 100,
  });
  return {
    data: rows.map((r) => ({
      id: r.id,
      status: r.status,
      household: { id: r.household.id, name: r.household.headName, phone: r.household.phone, houseNo: r.household.houseNo },
      rt: r.rt.code,
      createdAt: r.createdAt,
      handledBy: r.handledBy?.name ?? null,
      handledAt: r.handledAt,
    })),
    meta: { pending: status === "PENDING" ? rows.length : await prisma.passwordResetRequest.count({ where: { ...rtScope(user), status: "PENDING" } }) },
  };
}

/** Abaikan permintaan (mis. bukan dari pemilik akun). */
export async function dismissResetRequest(user: AuthUser, id: string, actor: Actor) {
  requireHouseholdManager(user);
  const r = await prisma.passwordResetRequest.findFirst({ where: { id, ...rtScope(user), status: "PENDING" } });
  if (!r) throw errors.notFound("Permintaan tidak ditemukan atau sudah ditangani.");
  await prisma.$transaction(async (tx) => {
    await tx.passwordResetRequest.update({ where: { id }, data: { status: "DISMISSED", handledById: user.id, handledAt: new Date() } });
    await audit(actor, "WARGA_PASSWORD_RESET_DISMISS", "household", r.householdId, { requestId: id }, tx);
  });
}

/** Dipanggil saat pengurus mereset password warga: permintaan terbuka KK itu ditandai selesai. */
export async function completeResetRequests(tx: Prisma.TransactionClient, householdId: string, userId: string) {
  await tx.passwordResetRequest.updateMany({
    where: { householdId, status: "PENDING" },
    data: { status: "DONE", handledById: userId, handledAt: new Date() },
  });
}
