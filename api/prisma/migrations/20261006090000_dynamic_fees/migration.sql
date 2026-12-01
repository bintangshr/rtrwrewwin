-- Iuran dinamis per RT / RW menggantikan modul IPL bulanan.
-- Data IPL lama dipindahkan: setiap RT mendapat buku kas & jenis iuran "IPL" (bulanan) beserta tarif, pembebasan,
-- pembayaran (ID & nomor tetap), bulan lunas, pengingat, transaksi kas, dan tutup buku. Ditambah buku kas RW.

BEGIN;

-- ───── Enum ─────
CREATE TYPE "FeeScope" AS ENUM ('RT', 'RW');
CREATE TYPE "FeeSchedule" AS ENUM ('MONTHLY', 'YEARLY', 'ONCE');
CREATE TYPE "FeeTarget" AS ENUM ('ALL', 'CATEGORIES', 'HOUSEHOLDS');
ALTER TYPE "IplPaymentMethod" RENAME TO "PaymentMethod";
ALTER TYPE "IplPaymentStatus" RENAME TO "PaymentStatus";

CREATE TYPE "NotificationType_new" AS ENUM ('LETTER', 'COMPLAINT', 'ANNOUNCEMENT', 'FEE', 'ACCOUNT');
ALTER TABLE "warga_notifications" ALTER COLUMN "type" TYPE "NotificationType_new"
  USING (CASE WHEN "type"::text = 'IPL' THEN 'FEE' ELSE "type"::text END)::"NotificationType_new";
ALTER TYPE "NotificationType" RENAME TO "NotificationType_old";
ALTER TYPE "NotificationType_new" RENAME TO "NotificationType";
DROP TYPE "NotificationType_old";

CREATE TYPE "TransactionSource_new" AS ENUM ('MANUAL', 'FEE');
ALTER TABLE "transactions" ALTER COLUMN "source" DROP DEFAULT;
ALTER TABLE "transactions" ALTER COLUMN "source" TYPE "TransactionSource_new"
  USING (CASE WHEN "source"::text = 'IPL' THEN 'FEE' ELSE "source"::text END)::"TransactionSource_new";
ALTER TYPE "TransactionSource" RENAME TO "TransactionSource_old";
ALTER TYPE "TransactionSource_new" RENAME TO "TransactionSource";
DROP TYPE "TransactionSource_old";
ALTER TABLE "transactions" ALTER COLUMN "source" SET DEFAULT 'MANUAL';

-- ───── Tabel baru ─────
CREATE TABLE "cash_books" (
    "id" UUID NOT NULL,
    "scope" "FeeScope" NOT NULL,
    "rt_id" UUID,
    "billing_start" TEXT NOT NULL,
    "opening_balance" INTEGER NOT NULL DEFAULT 0,
    "bank_name" TEXT,
    "account_number" TEXT,
    "account_name" TEXT,
    "payment_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_books_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "household_categories" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "default_for" "ResidenceStatus",
    "is_fallback" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "household_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fees" (
    "id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "schedule" "FeeSchedule" NOT NULL,
    "voluntary" BOOLEAN NOT NULL DEFAULT false,
    "min_amount" INTEGER,
    "start_period" TEXT NOT NULL,
    "end_period" TEXT,
    "due_month" INTEGER,
    "due_date" DATE,
    "target" "FeeTarget" NOT NULL DEFAULT 'ALL',
    "target_category_ids" UUID[],
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "archived_at" TIMESTAMP(3),

    CONSTRAINT "fees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_rates" (
    "id" UUID NOT NULL,
    "fee_id" UUID NOT NULL,
    "effective_from" TEXT NOT NULL,
    "due_day" INTEGER,
    "amounts" JSONB NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_households" (
    "fee_id" UUID NOT NULL,
    "household_id" UUID NOT NULL,

    CONSTRAINT "fee_households_pkey" PRIMARY KEY ("fee_id","household_id")
);

-- CreateTable
CREATE TABLE "fee_exemptions" (
    "fee_id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "from_period" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_exemptions_pkey" PRIMARY KEY ("fee_id","household_id")
);

-- CreateTable
CREATE TABLE "fee_bills" (
    "id" UUID NOT NULL,
    "fee_id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "period" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "paid_at" DATE NOT NULL,
    "payment_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "code" SERIAL NOT NULL,
    "household_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paid_at" DATE,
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

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_items" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "fee_id" UUID NOT NULL,
    "period" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "payment_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_reminders" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "sent_by" UUID,
    "channel" "Channel" NOT NULL,
    "items_due" INTEGER NOT NULL,
    "amount_due" INTEGER NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cash_books_rt_id_key" ON "cash_books"("rt_id");

-- CreateIndex
CREATE UNIQUE INDEX "household_categories_name_key" ON "household_categories"("name");

-- CreateIndex
CREATE UNIQUE INDEX "household_categories_default_for_key" ON "household_categories"("default_for");

-- CreateIndex
CREATE INDEX "fees_book_id_idx" ON "fees"("book_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_rates_fee_id_effective_from_key" ON "fee_rates"("fee_id", "effective_from");

-- CreateIndex
CREATE INDEX "fee_bills_payment_id_idx" ON "fee_bills"("payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_bills_fee_id_household_id_period_key" ON "fee_bills"("fee_id", "household_id", "period");

-- CreateIndex
CREATE UNIQUE INDEX "payments_code_key" ON "payments"("code");

-- CreateIndex
CREATE UNIQUE INDEX "payments_transaction_id_key" ON "payments"("transaction_id");

-- CreateIndex
CREATE INDEX "payments_book_id_status_idx" ON "payments"("book_id", "status");

-- CreateIndex
CREATE INDEX "payments_household_id_status_idx" ON "payments"("household_id", "status");

-- CreateIndex
CREATE INDEX "payment_items_payment_id_idx" ON "payment_items"("payment_id");

-- CreateIndex
CREATE INDEX "payment_items_fee_id_period_idx" ON "payment_items"("fee_id", "period");

-- CreateIndex
CREATE INDEX "fee_reminders_household_id_sent_at_idx" ON "fee_reminders"("household_id", "sent_at");

-- ───── Kategori KK bawaan ─────
INSERT INTO "household_categories" ("id", "name", "default_for", "is_fallback", "position", "updated_at") VALUES
  (gen_random_uuid(), 'Milik', 'OWNED', true, 0, now()),
  (gen_random_uuid(), 'Kontrak', 'RENTED', false, 1, now());
ALTER TABLE "households" ADD COLUMN "category_id" UUID;

-- ───── Buku kas: satu per RT (dari pengaturan keuangan lama) + kas RW ─────
INSERT INTO "cash_books" ("id", "scope", "rt_id", "billing_start", "opening_balance", "bank_name", "account_number", "account_name", "payment_note", "updated_at")
SELECT gen_random_uuid(), 'RT', r."id", COALESCE(s."billing_start", to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM')), COALESCE(s."opening_balance", 0),
       s."bank_name", s."account_number", s."account_name", s."payment_note", COALESCE(s."updated_at", now())
FROM "rt" r LEFT JOIN "rt_finance_settings" s ON s."rt_id" = r."id";
INSERT INTO "cash_books" ("id", "scope", "rt_id", "billing_start", "updated_at") VALUES (gen_random_uuid(), 'RW', NULL, to_char(now() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM'), now());

-- ───── Jenis iuran "IPL" per RT ─────
INSERT INTO "fees" ("id", "book_id", "name", "description", "schedule", "start_period", "target", "target_category_ids", "created_by", "updated_at")
SELECT gen_random_uuid(), b."id", 'IPL', 'Iuran pengelolaan lingkungan (keamanan & kebersihan).', 'MONTHLY', b."billing_start", 'ALL', '{}',
       COALESCE(
         (SELECT ir."created_by" FROM "ipl_rates" ir WHERE ir."rt_id" = b."rt_id" ORDER BY ir."created_at" LIMIT 1),
         (SELECT u."id" FROM "users" u WHERE u."role" = 'RW_ADMIN' ORDER BY u."created_at" LIMIT 1),
         (SELECT u."id" FROM "users" u ORDER BY u."created_at" LIMIT 1)
       ),
       now()
FROM "cash_books" b WHERE b."scope" = 'RT';

-- Tarif IPL lama → versi nominal (rincian keamanan + kebersihan, berlaku untuk semua kategori).
INSERT INTO "fee_rates" ("id", "fee_id", "effective_from", "due_day", "amounts", "created_by", "created_at")
SELECT gen_random_uuid(), f."id", ir."effective_from", ir."due_day", jsonb_build_array(jsonb_build_object('categoryId', NULL, 'amount', ir."security_amount" + ir."cleaning_amount", 'components', jsonb_build_array(jsonb_build_object('label', 'Keamanan', 'amount', ir."security_amount"), jsonb_build_object('label', 'Kebersihan', 'amount', ir."cleaning_amount")))), ir."created_by", ir."created_at"
FROM "ipl_rates" ir JOIN "cash_books" b ON b."rt_id" = ir."rt_id" JOIN "fees" f ON f."book_id" = b."id";
-- Tarif bawaan lama (Rp 30.000 + Rp 20.000, jatuh tempo tgl 10) untuk bulan sebelum tarif pertama.
INSERT INTO "fee_rates" ("id", "fee_id", "effective_from", "due_day", "amounts", "created_by")
SELECT gen_random_uuid(), f."id", f."start_period", 10, jsonb_build_array(jsonb_build_object('categoryId', NULL, 'amount', 30000 + 20000, 'components', jsonb_build_array(jsonb_build_object('label', 'Keamanan', 'amount', 30000), jsonb_build_object('label', 'Kebersihan', 'amount', 20000)))), f."created_by"
FROM "fees" f
WHERE NOT EXISTS (SELECT 1 FROM "fee_rates" r WHERE r."fee_id" = f."id" AND r."effective_from" <= f."start_period");

-- Pembebasan IPL per KK.
INSERT INTO "fee_exemptions" ("fee_id", "household_id", "from_period", "reason")
SELECT f."id", h."id", h."ipl_exempt_from", h."ipl_exempt_reason"
FROM "households" h JOIN "cash_books" b ON b."rt_id" = h."rt_id" JOIN "fees" f ON f."book_id" = b."id"
WHERE h."ipl_exempt_from" IS NOT NULL;

-- ───── Transaksi kas & tutup buku → buku kas ─────
ALTER TABLE "transactions" ADD COLUMN "book_id" UUID;
UPDATE "transactions" t SET "book_id" = b."id" FROM "cash_books" b WHERE b."rt_id" = t."rt_id";
ALTER TABLE "transactions" ALTER COLUMN "book_id" SET NOT NULL;

ALTER TABLE "finance_reports" ADD COLUMN "book_id" UUID;
UPDATE "finance_reports" fr SET "book_id" = b."id" FROM "cash_books" b WHERE b."rt_id" = fr."rt_id";
ALTER TABLE "finance_reports" ALTER COLUMN "book_id" SET NOT NULL;

-- ───── Pembayaran (ID & nomor tetap) ─────
INSERT INTO "payments" ("id", "code", "household_id", "book_id", "amount", "method", "status", "paid_at", "proof_key", "proof_type", "note", "review_note",
                        "recorded_by", "reviewed_by", "reviewed_at", "transaction_id", "version", "created_at", "updated_at")
SELECT p."id", p."code", p."household_id", b."id", p."amount", p."method", p."status", p."paid_at"::date, p."proof_key", p."proof_type", p."note", p."review_note",
       p."recorded_by", p."reviewed_by", p."reviewed_at", p."transaction_id", p."version", p."created_at", p."updated_at"
FROM "ipl_payments" p JOIN "cash_books" b ON b."rt_id" = p."rt_id";
SELECT setval(pg_get_serial_sequence('payments', 'code'), COALESCE((SELECT max("code") FROM "payments"), 0) + 1, false);

-- Rincian pembayaran: satu item per bulan; nominal dari bulan lunas, atau tarif yang berlaku saat itu.
INSERT INTO "payment_items" ("id", "payment_id", "fee_id", "period", "amount")
SELECT gen_random_uuid(), p."id", f."id", per."period",
       COALESCE(bill."amount",
                (SELECT (r."amounts" -> 0 ->> 'amount')::int FROM "fee_rates" r
                  WHERE r."fee_id" = f."id" AND r."effective_from" <= per."period" ORDER BY r."effective_from" DESC LIMIT 1),
                0)
FROM "ipl_payments" p
JOIN "cash_books" b ON b."rt_id" = p."rt_id"
JOIN "fees" f ON f."book_id" = b."id"
CROSS JOIN LATERAL unnest(p."periods") AS per("period")
LEFT JOIN "ipl_bills" bill ON bill."payment_id" = p."id" AND bill."period" = per."period";

INSERT INTO "fee_bills" ("id", "fee_id", "household_id", "period", "amount", "paid_at", "payment_id", "created_at")
SELECT bill."id", f."id", bill."household_id", bill."period", bill."amount", bill."paid_at"::date, bill."payment_id", bill."created_at"
FROM "ipl_bills" bill
JOIN "ipl_payments" p ON p."id" = bill."payment_id"
JOIN "cash_books" b ON b."rt_id" = p."rt_id"
JOIN "fees" f ON f."book_id" = b."id";

INSERT INTO "fee_reminders" ("id", "household_id", "book_id", "sent_by", "channel", "items_due", "amount_due", "sent_at")
SELECT r."id", r."household_id", b."id", r."sent_by", r."channel", r."months_due", r."amount_due", r."sent_at"
FROM "ipl_reminders" r JOIN "households" h ON h."id" = r."household_id" JOIN "cash_books" b ON b."rt_id" = h."rt_id";

-- ───── Hapus struktur lama ─────
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_rt_id_fkey";
DROP INDEX "transactions_rt_id_date_idx";
ALTER TABLE "transactions" DROP COLUMN "rt_id";
ALTER TABLE "finance_reports" DROP CONSTRAINT "finance_reports_rt_id_fkey";
DROP INDEX "finance_reports_rt_id_period_key";
ALTER TABLE "finance_reports" DROP COLUMN "rt_id";
ALTER TABLE "households" DROP COLUMN "ipl_exempt_from", DROP COLUMN "ipl_exempt_reason";

DROP TABLE "ipl_bills";
DROP TABLE "ipl_reminders";
DROP TABLE "ipl_payments";
DROP TABLE "ipl_rates";
DROP TABLE "rt_finance_settings";
DROP TYPE "BillStatus";

-- CreateIndex
CREATE UNIQUE INDEX "finance_reports_book_id_period_key" ON "finance_reports"("book_id", "period");

-- CreateIndex
CREATE INDEX "transactions_book_id_date_idx" ON "transactions"("book_id", "date");

-- ───── Foreign key ─────
-- AddForeignKey
ALTER TABLE "households" ADD CONSTRAINT "households_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "household_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "cash_books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finance_reports" ADD CONSTRAINT "finance_reports_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "cash_books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_books" ADD CONSTRAINT "cash_books_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fees" ADD CONSTRAINT "fees_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "cash_books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fees" ADD CONSTRAINT "fees_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_rates" ADD CONSTRAINT "fee_rates_fee_id_fkey" FOREIGN KEY ("fee_id") REFERENCES "fees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_rates" ADD CONSTRAINT "fee_rates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_households" ADD CONSTRAINT "fee_households_fee_id_fkey" FOREIGN KEY ("fee_id") REFERENCES "fees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_households" ADD CONSTRAINT "fee_households_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_exemptions" ADD CONSTRAINT "fee_exemptions_fee_id_fkey" FOREIGN KEY ("fee_id") REFERENCES "fees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_exemptions" ADD CONSTRAINT "fee_exemptions_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_bills" ADD CONSTRAINT "fee_bills_fee_id_fkey" FOREIGN KEY ("fee_id") REFERENCES "fees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_bills" ADD CONSTRAINT "fee_bills_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_bills" ADD CONSTRAINT "fee_bills_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "cash_books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_items" ADD CONSTRAINT "payment_items_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_items" ADD CONSTRAINT "payment_items_fee_id_fkey" FOREIGN KEY ("fee_id") REFERENCES "fees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_reminders" ADD CONSTRAINT "fee_reminders_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_reminders" ADD CONSTRAINT "fee_reminders_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "cash_books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_reminders" ADD CONSTRAINT "fee_reminders_sent_by_fkey" FOREIGN KEY ("sent_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
