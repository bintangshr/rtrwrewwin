-- Posisi (geser) TTD RT & RW dan cap RW dari titik penanda di template surat.
ALTER TABLE "rw" ADD COLUMN "signature_offset_x_cm" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN "signature_offset_y_cm" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN "stamp_offset_x_cm" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN "stamp_offset_y_cm" DOUBLE PRECISION NOT NULL DEFAULT 0;
