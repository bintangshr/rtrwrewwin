-- Daftar dari aplikasi (NIK, No. HP, RT, password) dengan persetujuan pengurus RT.
-- Akun lama tetap disetujui (default APPROVED); KK lama tercatat sebagai data pengurus (STAFF).

-- CreateEnum
CREATE TYPE "AccountApproval" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RegistrationSource" AS ENUM ('STAFF', 'SELF');

-- AlterTable
ALTER TABLE "households" ADD COLUMN     "approved_at" TIMESTAMP(3),
ADD COLUMN     "registered_via" "RegistrationSource" NOT NULL DEFAULT 'STAFF';

-- AlterTable
ALTER TABLE "warga_accounts" ADD COLUMN     "approval" "AccountApproval" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "reject_reason" TEXT,
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by" UUID;

-- CreateIndex
CREATE INDEX "warga_accounts_approval_idx" ON "warga_accounts"("approval");

-- AddForeignKey
ALTER TABLE "warga_accounts" ADD CONSTRAINT "warga_accounts_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

