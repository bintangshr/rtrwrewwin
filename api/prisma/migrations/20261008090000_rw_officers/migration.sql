-- Pengurus RW per jabatan (Ketua / Sekretaris / Bendahara) memakai kolom users.position.
-- Sekretaris RW memeriksa kelengkapan surat sebelum TTD RW.

ALTER TYPE "LetterAction" ADD VALUE 'CHECK_RW';

ALTER TABLE "letter_requests" ADD COLUMN "rw_checked_at" TIMESTAMP(3),
ADD COLUMN "rw_checked_by" UUID;

ALTER TABLE "letter_requests" ADD CONSTRAINT "letter_requests_rw_checked_by_fkey" FOREIGN KEY ("rw_checked_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
