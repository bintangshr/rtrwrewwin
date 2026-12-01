-- CreateEnum
CREATE TYPE "StaffNotificationType" AS ENUM ('EMERGENCY_NEW', 'LETTER_WAITING', 'COMPLAINT_NEW', 'DEPOSIT_SUBMITTED', 'REGISTRATION_NEW');

-- CreateTable
CREATE TABLE "staff_devices" (
    "token" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" UUID,
    "platform" "DevicePlatform" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_devices_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "staff_notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "StaffNotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "ref_id" TEXT,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "staff_devices_user_id_idx" ON "staff_devices"("user_id");

-- CreateIndex
CREATE INDEX "staff_notifications_user_id_created_at_idx" ON "staff_notifications"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "staff_devices" ADD CONSTRAINT "staff_devices_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_devices" ADD CONSTRAINT "staff_devices_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_notifications" ADD CONSTRAINT "staff_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

