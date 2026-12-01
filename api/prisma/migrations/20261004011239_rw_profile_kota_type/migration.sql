-- CreateEnum
CREATE TYPE "KotaType" AS ENUM ('KOTA', 'KABUPATEN');

-- AlterTable
ALTER TABLE "rw" ADD COLUMN     "kota_type" "KotaType" NOT NULL DEFAULT 'KOTA';


-- Nama wilayah disimpan tanpa awalan; jenis daerah dipindah ke kolom kota_type.
UPDATE "rw" SET "kota_type" = 'KABUPATEN' WHERE "kota" ILIKE 'Kabupaten %' OR "kota" ILIKE 'Kab. %';
UPDATE "rw" SET
  "kelurahan" = regexp_replace("kelurahan", '^(Kelurahan|Kel\.|Desa)\s+', '', 'i'),
  "kecamatan" = regexp_replace("kecamatan", '^(Kecamatan|Kec\.)\s+', '', 'i'),
  "kota"      = regexp_replace("kota", '^(Kota|Kabupaten|Kab\.)\s+', '', 'i');
