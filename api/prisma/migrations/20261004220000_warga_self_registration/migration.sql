-- CreateEnum
CREATE TYPE "Verification" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RegistrationSource" AS ENUM ('STAFF', 'SELF');

-- AlterTable
ALTER TABLE "households" ADD COLUMN     "registered_via" "RegistrationSource" NOT NULL DEFAULT 'STAFF',
ADD COLUMN     "reject_reason" TEXT,
ADD COLUMN     "verification" "Verification" NOT NULL DEFAULT 'VERIFIED',
ADD COLUMN     "verified_at" TIMESTAMP(3),
ADD COLUMN     "verified_by" UUID,
ALTER COLUMN "head_nik_enc" DROP NOT NULL,
ALTER COLUMN "nik_hash" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "households_rt_id_verification_idx" ON "households"("rt_id", "verification");

-- AddForeignKey
ALTER TABLE "households" ADD CONSTRAINT "households_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- KK yang sudah ada (didaftarkan pengurus) dianggap terverifikasi sejak dibuat.
UPDATE "households" SET "verified_at" = "created_at" WHERE "verified_at" IS NULL;
