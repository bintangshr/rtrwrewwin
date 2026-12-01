import { Prisma } from "@prisma/client";
import { uniqueViolation } from "@/lib/errors";

// Helper bersama untuk akun pengurus (Admin RW & Admin RT).

/** Kolom yang aman dikirim ke client — passwordHash tidak pernah ikut. */
export const userPublicSelect = {
  id: true,
  name: true,
  username: true,
  phone: true,
  email: true,
  position: true,
  active: true,
  twoFaEnabled: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

type Tx = Prisma.TransactionClient;

export async function revokeAllSessions(tx: Tx, userId: string) {
  await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

/** TTD lama tidak dipakai untuk surat baru; surat yang sudah final tetap merujuk TTD-nya. */
export async function deactivateSignatures(tx: Tx, userId: string) {
  await tx.signature.updateMany({ where: { userId, active: true }, data: { active: false } });
}

/**
 * Soft delete akun. Username/HP/email dibebaskan agar bisa dipakai akun baru;
 * nilai aslinya tetap tercatat di audit log.
 */
export async function softDeleteUser(tx: Tx, user: { id: string; username: string; phone: string }) {
  const suffix = `#deleted-${user.id.slice(0, 8)}`;
  await tx.user.update({
    where: { id: user.id },
    data: {
      deletedAt: new Date(),
      active: false,
      username: `${user.username}${suffix}`,
      phone: `${user.phone}${suffix}`,
      email: null,
    },
  });
  await revokeAllSessions(tx, user.id);
  await deactivateSignatures(tx, user.id);
}

/** Ubah pelanggaran unique (P2002) menjadi 409 dengan nama kolom yang jelas. */
export const toDuplicateError = (err: unknown) =>
  uniqueViolation(err, { username: "Username", phone: "Nomor HP", email: "Email" });
