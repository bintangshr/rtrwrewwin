-- Posisi TTD per surat untuk PDF eksternal (geser saat tanda tangan).
ALTER TABLE "letter_requests" ADD COLUMN "sign_placement" JSONB;
