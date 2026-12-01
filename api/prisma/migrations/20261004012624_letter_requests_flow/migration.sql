-- AlterTable
ALTER TABLE "letter_requests" ADD COLUMN     "code" SERIAL NOT NULL,
ADD COLUMN     "doc_key" TEXT,
ADD COLUMN     "finalized_at" TIMESTAMP(3),
ADD COLUMN     "rt_signed_at" TIMESTAMP(3),
ADD COLUMN     "rt_signed_by" UUID,
ADD COLUMN     "rw_signed_at" TIMESTAMP(3),
ADD COLUMN     "rw_signed_by" UUID,
DROP COLUMN "attachments",
ADD COLUMN     "attachments" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "letter_counters" (
    "rw_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "last" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "letter_counters_pkey" PRIMARY KEY ("rw_id","year")
);

-- CreateIndex
CREATE UNIQUE INDEX "letter_requests_code_key" ON "letter_requests"("code");

-- CreateIndex
CREATE INDEX "letter_requests_household_id_idx" ON "letter_requests"("household_id");

-- AddForeignKey
ALTER TABLE "letter_requests" ADD CONSTRAINT "letter_requests_rt_signed_by_fkey" FOREIGN KEY ("rt_signed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letter_requests" ADD CONSTRAINT "letter_requests_rw_signed_by_fkey" FOREIGN KEY ("rw_signed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

