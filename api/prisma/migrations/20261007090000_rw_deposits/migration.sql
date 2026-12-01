-- Keuangan hanya untuk RW: iuran warga & kas RT dihapus, diganti setoran RT ke RW yang dicatat Admin RW.
BEGIN;

-- CreateEnum
CREATE TYPE "DepositStatus" AS ENUM ('RECORDED', 'VOID');

-- CreateEnum
CREATE TYPE "DueSchedule" AS ENUM ('MONTHLY', 'YEARLY', 'ONCE');

-- Iuran warga dihapus: lepas relasi lalu tabel iurannya.
-- DropForeignKey
ALTER TABLE "households" DROP CONSTRAINT "households_category_id_fkey";

-- DropForeignKey
ALTER TABLE "cash_books" DROP CONSTRAINT "cash_books_rt_id_fkey";

-- DropForeignKey
ALTER TABLE "fees" DROP CONSTRAINT "fees_book_id_fkey";

-- DropForeignKey
ALTER TABLE "fees" DROP CONSTRAINT "fees_created_by_fkey";

-- DropForeignKey
ALTER TABLE "fee_rates" DROP CONSTRAINT "fee_rates_fee_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_rates" DROP CONSTRAINT "fee_rates_created_by_fkey";

-- DropForeignKey
ALTER TABLE "fee_households" DROP CONSTRAINT "fee_households_fee_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_households" DROP CONSTRAINT "fee_households_household_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_exemptions" DROP CONSTRAINT "fee_exemptions_fee_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_exemptions" DROP CONSTRAINT "fee_exemptions_household_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_bills" DROP CONSTRAINT "fee_bills_fee_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_bills" DROP CONSTRAINT "fee_bills_household_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_bills" DROP CONSTRAINT "fee_bills_payment_id_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_household_id_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_book_id_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_recorded_by_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_reviewed_by_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_transaction_id_fkey";

-- DropForeignKey
ALTER TABLE "payment_items" DROP CONSTRAINT "payment_items_payment_id_fkey";

-- DropForeignKey
ALTER TABLE "payment_items" DROP CONSTRAINT "payment_items_fee_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_reminders" DROP CONSTRAINT "fee_reminders_household_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_reminders" DROP CONSTRAINT "fee_reminders_book_id_fkey";

-- DropForeignKey
ALTER TABLE "fee_reminders" DROP CONSTRAINT "fee_reminders_sent_by_fkey";

DROP TABLE "fee_reminders";
DROP TABLE "fee_bills";
DROP TABLE "payment_items";
DROP TABLE "payments";
DROP TABLE "fee_exemptions";
DROP TABLE "fee_households";
DROP TABLE "fee_rates";
DROP TABLE "fees";

-- Kas RT dihapus (transaksi & laporan bulanannya ikut dihapus); kas RW tetap.
DELETE FROM "finance_reports" WHERE "book_id" IN (SELECT "id" FROM "cash_books" WHERE "scope" = 'RT');
DELETE FROM "transactions" WHERE "book_id" IN (SELECT "id" FROM "cash_books" WHERE "scope" = 'RT');
DELETE FROM "cash_books" WHERE "scope" = 'RT';
-- Pemasukan iuran lama di kas RW tetap tercatat sebagai transaksi biasa.
UPDATE "transactions" SET "source" = 'MANUAL' WHERE "source" = 'FEE';

-- Notifikasi iuran di aplikasi warga & izin keuangan pengurus RT tidak dipakai lagi.
DELETE FROM "warga_notifications" WHERE "type" = 'FEE';
DELETE FROM "rt_permissions" WHERE "permission_key" = 'finance.manage';
DELETE FROM "rt_permission_limits" WHERE "permission_key" = 'finance.manage';
DELETE FROM "user_permissions" WHERE "permission_key" = 'finance.manage';

-- AlterEnum
CREATE TYPE "TransactionSource_new" AS ENUM ('MANUAL', 'DEPOSIT');
ALTER TABLE "transactions" ALTER COLUMN "source" DROP DEFAULT;
ALTER TABLE "transactions" ALTER COLUMN "source" TYPE "TransactionSource_new" USING ("source"::text::"TransactionSource_new");
ALTER TYPE "TransactionSource" RENAME TO "TransactionSource_old";
ALTER TYPE "TransactionSource_new" RENAME TO "TransactionSource";
DROP TYPE "TransactionSource_old";
ALTER TABLE "transactions" ALTER COLUMN "source" SET DEFAULT 'MANUAL';

-- AlterEnum
CREATE TYPE "NotificationType_new" AS ENUM ('LETTER', 'COMPLAINT', 'ANNOUNCEMENT', 'ACCOUNT');
ALTER TABLE "warga_notifications" ALTER COLUMN "type" TYPE "NotificationType_new" USING ("type"::text::"NotificationType_new");
ALTER TYPE "NotificationType" RENAME TO "NotificationType_old";
ALTER TYPE "NotificationType_new" RENAME TO "NotificationType";
DROP TYPE "NotificationType_old";

-- DropIndex
DROP INDEX "cash_books_rt_id_key";

-- AlterTable
ALTER TABLE "households" DROP COLUMN "category_id";

-- AlterTable
ALTER TABLE "cash_books" DROP COLUMN "account_name",
DROP COLUMN "account_number",
DROP COLUMN "bank_name",
DROP COLUMN "payment_note",
DROP COLUMN "rt_id",
DROP COLUMN "scope";

-- DropTable
DROP TABLE "household_categories";

-- DropEnum
DROP TYPE "PaymentStatus";

-- DropEnum
DROP TYPE "FeeScope";

-- DropEnum
DROP TYPE "FeeSchedule";

-- DropEnum
DROP TYPE "FeeTarget";

-- CreateTable
CREATE TABLE "rt_dues" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "schedule" "DueSchedule" NOT NULL,
    "start_period" TEXT NOT NULL,
    "end_period" TEXT,
    "due_day" INTEGER,
    "due_month" INTEGER,
    "due_date" DATE,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "archived_at" TIMESTAMP(3),

    CONSTRAINT "rt_dues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rt_due_rates" (
    "id" UUID NOT NULL,
    "due_id" UUID NOT NULL,
    "effective_from" TEXT NOT NULL,
    "amounts" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rt_due_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rt_deposits" (
    "id" UUID NOT NULL,
    "code" SERIAL NOT NULL,
    "rt_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "DepositStatus" NOT NULL DEFAULT 'RECORDED',
    "paid_at" DATE NOT NULL,
    "proof_key" TEXT,
    "proof_type" TEXT,
    "note" TEXT,
    "void_note" TEXT,
    "recorded_by" UUID NOT NULL,
    "voided_by" UUID,
    "voided_at" TIMESTAMP(3),
    "transaction_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rt_deposits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rt_deposit_items" (
    "id" UUID NOT NULL,
    "deposit_id" UUID NOT NULL,
    "due_id" UUID NOT NULL,
    "period" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "rt_deposit_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rt_due_bills" (
    "id" UUID NOT NULL,
    "due_id" UUID NOT NULL,
    "rt_id" UUID NOT NULL,
    "period" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "paid_at" DATE NOT NULL,
    "deposit_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rt_due_bills_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rt_due_rates_due_id_effective_from_key" ON "rt_due_rates"("due_id", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX "rt_deposits_code_key" ON "rt_deposits"("code");

-- CreateIndex
CREATE UNIQUE INDEX "rt_deposits_transaction_id_key" ON "rt_deposits"("transaction_id");

-- CreateIndex
CREATE INDEX "rt_deposits_rt_id_status_idx" ON "rt_deposits"("rt_id", "status");

-- CreateIndex
CREATE INDEX "rt_deposit_items_deposit_id_idx" ON "rt_deposit_items"("deposit_id");

-- CreateIndex
CREATE INDEX "rt_deposit_items_due_id_period_idx" ON "rt_deposit_items"("due_id", "period");

-- CreateIndex
CREATE INDEX "rt_due_bills_deposit_id_idx" ON "rt_due_bills"("deposit_id");

-- CreateIndex
CREATE UNIQUE INDEX "rt_due_bills_due_id_rt_id_period_key" ON "rt_due_bills"("due_id", "rt_id", "period");

-- AddForeignKey
ALTER TABLE "rt_dues" ADD CONSTRAINT "rt_dues_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_due_rates" ADD CONSTRAINT "rt_due_rates_due_id_fkey" FOREIGN KEY ("due_id") REFERENCES "rt_dues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_due_rates" ADD CONSTRAINT "rt_due_rates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_deposits" ADD CONSTRAINT "rt_deposits_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_deposits" ADD CONSTRAINT "rt_deposits_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_deposits" ADD CONSTRAINT "rt_deposits_voided_by_fkey" FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_deposits" ADD CONSTRAINT "rt_deposits_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_deposit_items" ADD CONSTRAINT "rt_deposit_items_deposit_id_fkey" FOREIGN KEY ("deposit_id") REFERENCES "rt_deposits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_deposit_items" ADD CONSTRAINT "rt_deposit_items_due_id_fkey" FOREIGN KEY ("due_id") REFERENCES "rt_dues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_due_bills" ADD CONSTRAINT "rt_due_bills_due_id_fkey" FOREIGN KEY ("due_id") REFERENCES "rt_dues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_due_bills" ADD CONSTRAINT "rt_due_bills_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rt_due_bills" ADD CONSTRAINT "rt_due_bills_deposit_id_fkey" FOREIGN KEY ("deposit_id") REFERENCES "rt_deposits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
