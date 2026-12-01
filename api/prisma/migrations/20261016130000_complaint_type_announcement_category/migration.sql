-- Jenis masukan warga (kritik / saran / laporan) dan kategori sesuai proposal; kategori pengumuman.

CREATE TYPE "ComplaintType" AS ENUM ('CRITIQUE', 'SUGGESTION', 'REPORT');
ALTER TABLE "complaints" ADD COLUMN "type" "ComplaintType" NOT NULL DEFAULT 'REPORT';
CREATE INDEX "complaints_type_idx" ON "complaints"("type");

-- Kategori pengaduan baru: DRAINAGE → INFRASTRUCTURE, ORDER → ENVIRONMENT, lainnya tetap.
ALTER TYPE "ComplaintCategory" RENAME TO "ComplaintCategory_old";
CREATE TYPE "ComplaintCategory" AS ENUM ('ENVIRONMENT', 'CLEANLINESS', 'INFRASTRUCTURE', 'SERVICE', 'FACILITY', 'SECURITY', 'OTHER');
ALTER TABLE "complaints" ALTER COLUMN "category" TYPE "ComplaintCategory" USING (
  CASE "category"::text
    WHEN 'DRAINAGE' THEN 'INFRASTRUCTURE'
    WHEN 'ORDER' THEN 'ENVIRONMENT'
    ELSE "category"::text
  END
)::"ComplaintCategory";
DROP TYPE "ComplaintCategory_old";

CREATE TYPE "AnnouncementCategory" AS ENUM ('GENERAL', 'EVENT', 'ENVIRONMENT', 'ADMINISTRATION', 'SECURITY');
ALTER TABLE "announcements" ADD COLUMN "category" "AnnouncementCategory" NOT NULL DEFAULT 'GENERAL';
