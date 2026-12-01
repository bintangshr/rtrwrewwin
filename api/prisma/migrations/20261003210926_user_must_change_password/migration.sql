-- Akun yang sudah ada tidak dipaksa ganti password; akun baru (dibuat/di-reset Admin RW) wajib ganti.
ALTER TABLE "users" ADD COLUMN "must_change_password" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "password_changed_at" TIMESTAMP(3);

ALTER TABLE "users" ALTER COLUMN "must_change_password" SET DEFAULT true;
