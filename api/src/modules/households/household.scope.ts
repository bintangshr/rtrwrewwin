import type { Prisma } from "@prisma/client";

/**
 * KK yang diakui sebagai warga: disiapkan pengurus, atau dari pendaftaran aplikasi yang sudah disetujui RT.
 * Pendaftaran yang menunggu/ditolak tidak ikut daftar warga, laporan, maupun penerima pengumuman.
 */
export const recognizedHousehold: Prisma.HouseholdWhereInput = {
  OR: [
    { registeredVia: "STAFF", NOT: { account: { approval: { in: ["PENDING", "REJECTED"] } } } },
    { account: { approval: "APPROVED" } },
  ],
};

/** Bulan awal penagihan KK: KK dari aplikasi sejak disetujui RT; selainnya sejak terdaftar. */
export const joinedAt = (h: { createdAt: Date; approvedAt?: Date | null }) => h.approvedAt ?? h.createdAt;
