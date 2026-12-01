-- DropForeignKey
ALTER TABLE "emergency_alerts" DROP CONSTRAINT "emergency_alerts_rt_id_fkey";

-- AlterTable
ALTER TABLE "emergency_alerts" ADD COLUMN     "location" TEXT,
ADD COLUMN     "sender_user_id" UUID,
ALTER COLUMN "household_id" DROP NOT NULL,
ALTER COLUMN "account_id" DROP NOT NULL,
ALTER COLUMN "rt_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "emergency_alerts_sender_user_id_status_idx" ON "emergency_alerts"("sender_user_id", "status");

-- AddForeignKey
ALTER TABLE "emergency_alerts" ADD CONSTRAINT "emergency_alerts_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "emergency_alerts" ADD CONSTRAINT "emergency_alerts_sender_user_id_fkey" FOREIGN KEY ("sender_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Setiap peringatan punya pengirim: KK warga atau akun pengurus.
ALTER TABLE "emergency_alerts" ADD CONSTRAINT "emergency_alerts_sender_check" CHECK ("household_id" IS NOT NULL OR "sender_user_id" IS NOT NULL);
