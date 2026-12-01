-- CreateEnum
CREATE TYPE "DevicePlatform" AS ENUM ('ANDROID', 'IOS', 'WEB');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('LETTER', 'COMPLAINT', 'ANNOUNCEMENT', 'IPL', 'ACCOUNT');

-- CreateEnum
CREATE TYPE "ResetRequestStatus" AS ENUM ('PENDING', 'DONE', 'DISMISSED');

-- CreateTable
CREATE TABLE "warga_devices" (
    "token" TEXT NOT NULL,
    "account_id" UUID NOT NULL,
    "session_id" UUID,
    "platform" "DevicePlatform" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warga_devices_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "warga_notifications" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "ref_id" TEXT,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warga_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_requests" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "rt_id" UUID NOT NULL,
    "status" "ResetRequestStatus" NOT NULL DEFAULT 'PENDING',
    "ip" TEXT,
    "handled_by" UUID,
    "handled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "warga_devices_account_id_idx" ON "warga_devices"("account_id");

-- CreateIndex
CREATE INDEX "warga_notifications_household_id_created_at_idx" ON "warga_notifications"("household_id", "created_at");

-- CreateIndex
CREATE INDEX "password_reset_requests_rt_id_status_idx" ON "password_reset_requests"("rt_id", "status");

-- CreateIndex
CREATE INDEX "password_reset_requests_household_id_status_idx" ON "password_reset_requests"("household_id", "status");

-- AddForeignKey
ALTER TABLE "warga_devices" ADD CONSTRAINT "warga_devices_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "warga_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warga_devices" ADD CONSTRAINT "warga_devices_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "warga_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warga_notifications" ADD CONSTRAINT "warga_notifications_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_requests" ADD CONSTRAINT "password_reset_requests_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_requests" ADD CONSTRAINT "password_reset_requests_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_requests" ADD CONSTRAINT "password_reset_requests_handled_by_fkey" FOREIGN KEY ("handled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

