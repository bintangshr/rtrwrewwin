-- Hardening: nomor HP tertunda saat klaim KK pengurus, deteksi reuse refresh token, optimistic lock KK.

ALTER TABLE "warga_accounts" ADD COLUMN "pending_phone" TEXT;
CREATE UNIQUE INDEX "warga_accounts_pending_phone_key" ON "warga_accounts"("pending_phone");

ALTER TABLE "sessions" ADD COLUMN "previous_refresh_token_hash" TEXT;
ALTER TABLE "warga_sessions" ADD COLUMN "previous_refresh_token_hash" TEXT;

ALTER TABLE "households" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
