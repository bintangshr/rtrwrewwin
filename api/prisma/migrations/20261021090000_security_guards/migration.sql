-- Keamanan: akun satpam (role SECURITY), PIC Keamanan RW (position KEAMANAN), jadwal jaga, status darurat HANDLING.
-- AlterEnum
-- Urutan enum dipakai untuk mengurutkan daftar (aktif, ditangani, lalu yang sudah ditutup).
ALTER TYPE "EmergencyStatus" ADD VALUE 'HANDLING' BEFORE 'CANCELLED';

-- AlterEnum
ALTER TYPE "Position" ADD VALUE 'KEAMANAN';

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'SECURITY';

-- AlterEnum
ALTER TYPE "StaffNotificationType" ADD VALUE 'SHIFT_ASSIGNED';
ALTER TYPE "StaffNotificationType" ADD VALUE 'EMERGENCY_HANDLING';

-- AlterTable
ALTER TABLE "emergency_alerts" ADD COLUMN     "handled_at" TIMESTAMP(3),
ADD COLUMN     "handled_by" UUID;

-- CreateTable
CREATE TABLE "security_shifts" (
    "id" UUID NOT NULL,
    "guard_id" UUID NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "all_rts" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "security_shifts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "security_shifts_time_check" CHECK ("ends_at" > "starts_at")
);

-- CreateTable
CREATE TABLE "security_shift_rts" (
    "shift_id" UUID NOT NULL,
    "rt_id" UUID NOT NULL,

    CONSTRAINT "security_shift_rts_pkey" PRIMARY KEY ("shift_id","rt_id")
);

-- CreateIndex
CREATE INDEX "security_shifts_starts_at_ends_at_idx" ON "security_shifts"("starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "security_shifts_guard_id_starts_at_idx" ON "security_shifts"("guard_id", "starts_at");

-- CreateIndex
CREATE INDEX "security_shift_rts_rt_id_idx" ON "security_shift_rts"("rt_id");

-- AddForeignKey
ALTER TABLE "emergency_alerts" ADD CONSTRAINT "emergency_alerts_handled_by_fkey" FOREIGN KEY ("handled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_shifts" ADD CONSTRAINT "security_shifts_guard_id_fkey" FOREIGN KEY ("guard_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_shifts" ADD CONSTRAINT "security_shifts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_shift_rts" ADD CONSTRAINT "security_shift_rts_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "security_shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "security_shift_rts" ADD CONSTRAINT "security_shift_rts_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

