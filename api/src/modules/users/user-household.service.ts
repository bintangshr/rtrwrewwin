import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { isRwFull, type AuthUser } from "@/lib/rbac";

// Tautan akun pengurus ↔ KK (pengurus yang juga warga). Diatur Ketua RW; dipakai untuk mencegah pengurus
// memproses pengajuan keluarganya sendiri dan agar aplikasi bisa menawarkan masuk sebagai warga.

const select = {
  id: true,
  name: true,
  household: { select: { id: true, headName: true, rt: { select: { id: true, code: true } } } },
} satisfies Prisma.UserSelect;

type Row = Prisma.UserGetPayload<{ select: typeof select }>;
const view = (u: Row) => ({ userId: u.id, name: u.name, household: u.household });

function assertManager(user: AuthUser) {
  if (!isRwFull(user)) throw errors.forbidden("Hanya Ketua RW yang dapat menautkan akun pengurus ke data KK.");
}

async function findStaff(id: string) {
  const u = await prisma.user.findFirst({ where: { id, deletedAt: null }, select });
  if (!u) throw errors.notFound("Akun pengurus tidak ditemukan.");
  return u;
}

export async function getStaffHousehold(user: AuthUser, id: string) {
  assertManager(user);
  return view(await findStaff(id));
}

/** `householdId` null = lepas tautan. Satu KK hanya untuk satu akun pengurus. */
export async function setStaffHousehold(user: AuthUser, id: string, householdId: string | null, actor: Actor) {
  assertManager(user);
  await findStaff(id);
  if (householdId) {
    const h = await prisma.household.findFirst({ where: { id: householdId, deletedAt: null }, select: { status: true } });
    if (!h) throw new ApiError(422, "HOUSEHOLD_NOT_FOUND", "Data KK tidak ditemukan.");
    if (h.status !== "ACTIVE") throw new ApiError(422, "HOUSEHOLD_MOVED", "Data KK ini sudah ditandai pindah.");
  }
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({ where: { id }, data: { householdId }, select });
      await audit(actor, "STAFF_HOUSEHOLD_SET", "user", id, { householdId }, tx);
      return u;
    });
    return view(updated);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new ApiError(409, "HOUSEHOLD_LINKED", "Data KK ini sudah ditautkan ke akun pengurus lain.");
    }
    throw err;
  }
}
