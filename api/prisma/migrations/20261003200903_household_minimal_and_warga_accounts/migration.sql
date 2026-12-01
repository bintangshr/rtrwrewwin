-- CreateEnum
CREATE TYPE "HouseholdStatus" AS ENUM ('ACTIVE', 'MOVED');

-- DropIndex
DROP INDEX "households_rt_id_idx";

-- AlterTable
ALTER TABLE "households" ADD COLUMN     "created_by" UUID,
ADD COLUMN     "move_note" TEXT,
ADD COLUMN     "moved_at" DATE,
ADD COLUMN     "status" "HouseholdStatus" NOT NULL DEFAULT 'ACTIVE',
ALTER COLUMN "kk_number_enc" DROP NOT NULL,
ALTER COLUMN "house_no" DROP NOT NULL,
ALTER COLUMN "residence_status" DROP NOT NULL,
ALTER COLUMN "ktp_key" DROP NOT NULL;

-- CreateTable
CREATE TABLE "warga_accounts" (
    "id" UUID NOT NULL,
    "household_id" UUID NOT NULL,
    "password_hash" TEXT NOT NULL,
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "password_changed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warga_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warga_sessions" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "last_used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warga_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "warga_accounts_household_id_key" ON "warga_accounts"("household_id");

-- CreateIndex
CREATE UNIQUE INDEX "warga_sessions_refresh_token_hash_key" ON "warga_sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "warga_sessions_account_id_idx" ON "warga_sessions"("account_id");

-- CreateIndex
CREATE UNIQUE INDEX "households_phone_key" ON "households"("phone");

-- CreateIndex
CREATE INDEX "households_rt_id_status_idx" ON "households"("rt_id", "status");

-- AddForeignKey
ALTER TABLE "warga_accounts" ADD CONSTRAINT "warga_accounts_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warga_sessions" ADD CONSTRAINT "warga_sessions_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "warga_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

