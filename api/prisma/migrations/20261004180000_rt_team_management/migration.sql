-- AlterEnum
ALTER TYPE "Position" ADD VALUE 'STAF';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "title" TEXT;

-- CreateTable
CREATE TABLE "rt_permission_limits" (
    "rt_id" UUID NOT NULL,
    "permission_key" TEXT NOT NULL,
    "allowed" BOOLEAN NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rt_permission_limits_pkey" PRIMARY KEY ("rt_id","permission_key")
);

-- CreateTable
CREATE TABLE "user_permissions" (
    "user_id" UUID NOT NULL,
    "permission_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_permissions_pkey" PRIMARY KEY ("user_id","permission_key")
);

-- AddForeignKey
ALTER TABLE "rt_permission_limits" ADD CONSTRAINT "rt_permission_limits_rt_id_fkey" FOREIGN KEY ("rt_id") REFERENCES "rt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

