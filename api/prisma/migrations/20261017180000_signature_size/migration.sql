-- Ukuran TTD (RT & RW) dan cap RW di dokumen surat, diatur Admin RW.
ALTER TABLE "rw" ADD COLUMN "signature_height_cm" DOUBLE PRECISION NOT NULL DEFAULT 1.8,
ADD COLUMN "stamp_size_cm" DOUBLE PRECISION NOT NULL DEFAULT 2.6;
