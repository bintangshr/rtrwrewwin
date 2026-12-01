-- CreateEnum
CREATE TYPE "TemplateSource" AS ENUM ('DOCX', 'EDITOR');

-- AlterTable
ALTER TABLE "letter_templates" ADD COLUMN     "created_by" UUID,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "fields" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "file_name" TEXT,
ADD COLUMN     "source" "TemplateSource" NOT NULL DEFAULT 'DOCX';

