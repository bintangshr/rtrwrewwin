-- CreateEnum
CREATE TYPE "ComplaintCategory" AS ENUM ('FACILITY', 'CLEANLINESS', 'DRAINAGE', 'SECURITY', 'ORDER', 'OTHER');

-- CreateEnum
CREATE TYPE "ComplaintAction" AS ENUM ('SUBMIT', 'PROCESS', 'RESOLVE', 'REJECT');

-- AlterTable
ALTER TABLE "complaint_events" DROP COLUMN "action",
ADD COLUMN     "action" "ComplaintAction" NOT NULL;

-- AlterTable
ALTER TABLE "complaints" ADD COLUMN     "closed_at" TIMESTAMP(3),
ADD COLUMN     "code" SERIAL NOT NULL,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0,
DROP COLUMN "category",
ADD COLUMN     "category" "ComplaintCategory" NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "complaints_code_key" ON "complaints"("code");

-- CreateIndex
CREATE INDEX "complaints_created_at_idx" ON "complaints"("created_at");

