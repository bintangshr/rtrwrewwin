-- DropIndex
DROP INDEX "announcements_author_scope_published_at_idx";

-- AlterTable
ALTER TABLE "announcements" DROP COLUMN "author_scope",
ADD COLUMN     "author_rt_id" UUID,
ADD COLUMN     "edited_at" TIMESTAMP(3),
ADD COLUMN     "image_key" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "published_at" SET NOT NULL,
ALTER COLUMN "published_at" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "announcements_author_rt_id_published_at_idx" ON "announcements"("author_rt_id", "published_at");

-- CreateIndex
CREATE INDEX "announcements_published_at_idx" ON "announcements"("published_at");

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_author_rt_id_fkey" FOREIGN KEY ("author_rt_id") REFERENCES "rt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

