-- AlterEnum
ALTER TYPE "TemplateSource" ADD VALUE 'EXTERNAL_PDF';

-- AlterTable
ALTER TABLE "letter_requests" ADD COLUMN "source_pdf_key" TEXT;
