-- AlterTable
ALTER TABLE "users" ADD COLUMN     "household_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "users_household_id_key" ON "users"("household_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_household_id_fkey" FOREIGN KEY ("household_id") REFERENCES "households"("id") ON DELETE SET NULL ON UPDATE CASCADE;

