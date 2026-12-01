-- Daftar mandiri + verifikasi RT diganti aktivasi akun lewat NIK yang sudah disiapkan pengurus.
-- NIK kembali wajib; No. HP boleh kosong sampai akun diaktifkan.

-- DropForeignKey
ALTER TABLE "households" DROP CONSTRAINT "households_verified_by_fkey";

-- DropIndex
DROP INDEX "households_rt_id_verification_idx";

-- AlterTable
ALTER TABLE "households" DROP COLUMN "registered_via",
DROP COLUMN "reject_reason",
DROP COLUMN "verification",
DROP COLUMN "verified_at",
DROP COLUMN "verified_by",
ALTER COLUMN "head_nik_enc" SET NOT NULL,
ALTER COLUMN "nik_hash" SET NOT NULL,
ALTER COLUMN "phone" DROP NOT NULL;

-- DropEnum
DROP TYPE "RegistrationSource";

-- DropEnum
DROP TYPE "Verification";

