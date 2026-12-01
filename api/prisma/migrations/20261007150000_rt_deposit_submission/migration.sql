-- Pengurus RT bisa melihat tagihan dari RW dan mengirim bukti setoran; Admin RW memverifikasi.

-- Status setoran: dikirim RT (menunggu verifikasi), ditolak, dibatalkan RT.
ALTER TYPE "DepositStatus" ADD VALUE 'PENDING';
ALTER TYPE "DepositStatus" ADD VALUE 'REJECTED';
ALTER TYPE "DepositStatus" ADD VALUE 'CANCELLED';

-- Rekening tujuan setoran RT di kas RW.
ALTER TABLE "cash_books" ADD COLUMN "account_name" TEXT,
ADD COLUMN "account_number" TEXT,
ADD COLUMN "bank_name" TEXT,
ADD COLUMN "payment_note" TEXT;

-- Hasil verifikasi setoran yang dikirim RT.
ALTER TABLE "rt_deposits" ADD COLUMN "review_note" TEXT,
ADD COLUMN "reviewed_at" TIMESTAMP(3),
ADD COLUMN "reviewed_by" UUID;

ALTER TABLE "rt_deposits" ADD CONSTRAINT "rt_deposits_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Izin baru "Bayar tagihan RW": bawaan Bendahara (Ketua selalu punya semua izin dalam batas RW).
INSERT INTO "rt_permissions" ("id", "rt_id", "position", "permission_key", "allowed", "created_at", "updated_at")
SELECT gen_random_uuid(), r."id", p."position"::"Position", 'billing.pay_rt', p."allowed", now(), now()
FROM "rt" r
CROSS JOIN (VALUES ('SEKRETARIS', false), ('BENDAHARA', true)) AS p("position", "allowed")
ON CONFLICT ("rt_id", "position", "permission_key") DO NOTHING;
