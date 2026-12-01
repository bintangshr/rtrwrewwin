-- Tarif lama (per RW) diganti tarif per RT; RT tanpa tarif memakai default aplikasi.
DELETE FROM "ipl_rates";

-- CreateEnum
CREATE TYPE "IplPaymentMethod" AS ENUM ('CASH', 'TRANSFER');

-- CreateEnum
CREATE TYPE "IplPaymentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'VOID');

-- CreateEnum
CREATE TYPE "TransactionSource" AS ENUM ('MANUAL', 'IPL');

-- AlterEnum
BEGIN;
CREATE TYPE "BillStatus_new" AS ENUM ('PAID');
ALTER TABLE "public"."ipl_bills" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "ipl_bills" ALTER COLUMN "status" TYPE "BillStatus_new" USING ("status"::text::"BillStatus_new");
ALTER TYPE "BillStatus" RENAME TO "BillStatus_old";
ALTER TYPE "BillStatus_new" RENAME TO "BillStatus";
DROP TYPE "public"."BillStatus_old";
ALTER TABLE "ipl_bills" ALTER COLUMN "status" SET DEFAULT 'PAID';
COMMIT;

-- DropForeignKey
ALTER TABLE "ipl_rates" DROP CONSTRAINT "ipl_rates_rw_id_fkey";

-- DropIndex
DROP INDEX "ipl_bills_period_status_idx";

-- DropIndex
DROP INDEX "ipl_rates_rw_id_effective_from_idx";

-- AlterTable
ALTER TABLE "finance_reports" DROP COLUMN "created_at",
DROP COLUMN "status",
DROP COLUMN "updated_at",
ADD COLUMN     "closed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "closed_by" UUID NOT NULL;

-- AlterTable
ALTER TABLE "households" ADD COLUMN     "ipl_exempt_from" TEXT,
ADD COLUMN     "ipl_exempt_reason" TEXT;

-- AlterTable
ALTER TABLE "ipl_bills" DROP COLUMN "updated_at",
ALTER COLUMN "status" SET DEFAULT 'PAID',
ALTER COLUMN "paid_at" SET NOT NULL,
DROP COLUMN "payment_id",
ADD COLUMN     "payment_id" UUID NOT NULL;

-- AlterTable
ALTER TABLE "ipl_rates" DROP COLUMN "late_fee",
DROP COLUMN "rw_id",
ADD COLUMN     "created_by" UUID NOT NULL,
ADD COLUMN     "rt_id" UUID NOT NULL,
ALTER COLUMN "effective_from" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "proof_type" TEXT,
ADD COLUMN     "source" "TransactionSource" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0;

-- DropEnum
DROP TYPE "ReportStatus";

-- CreateTable
CREATE TABLE "rt_finance_settings" (
    "rt_id" UUID NOT NULL,
    "billing_start" TEXT NOT NULL,
    "opening_balance" INTEGER NOT NULL DEFAULT 0,
    "bank_name" TEXT,
    "account_number" TEXT,
    "account_name" TEXT,
    "payment_note" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rt_finance_settings_pkey" PRIMARY KEY ("rt_id")
);

-- CreateTable
CREATE TABLE "ipl_payments" (
    "id" UUID NOT NULL,
    "code" SERIAL NOT NULL,
    "household_id" UUID NOT NULL,
    "rt_id" UUID NOT NULL,
    "periods" TEXT[],
    "amount" INTEGER NOT NULL,
    "method" "IplPaymentMethod" NOT NULL,
    "status" "IplPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" TIMESTAMP(3),
    "proof_key" TEXT,
    "proof_type" TEXT,
    "note" TEXT,
    "review_note" TEXT,
    "recorded_by" UUID,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMP(3),
    "transaction_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ipl_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ipl_payments_code_key" ON "ipl_payments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ipl_payments_transaction_id_key" ON "ipl_payments"("transaction_id");

-- CreateIndex
CREATE INDEX "ipl_payments_rt_id_status_idx" ON "ipl_payments"("rt_id", "status");

-- CreateIndex
CREATE INDEX "ipl_payments_household_id_status_idx" ON "ipl_payments"("household_id", "status");

-- CreateIndex
CREATE INDEX "ipl_bills_payment_id_idx" ON "ipl_bills"("payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "ipl_rates_rt_id_effective_from_key" ON "ipl_rates"("rt_id", "effective_from");

-- AddForeignKey
ALTER TABLE "rt_finance_settings" ADD CONSTRAINT "rt_finance_settings_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_rates" ADD CONSTRAINT "ipl_rates_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_rates" ADD CONSTRAINT "ipl_rates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_bills" ADD CONSTRAINT "ipl_bills_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "ipl_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_payments" ADD CONSTRAINT "ipl_payments_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_payments" ADD CONSTRAINT "ipl_payments_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_payments" ADD CONSTRAINT "ipl_payments_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_payments" ADD CONSTRAINT "ipl_payments_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ipl_payments" ADD CONSTRAINT "ipl_payments_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_reports" ADD CONSTRAINT "finance_reports_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

