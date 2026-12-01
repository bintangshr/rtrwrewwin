import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { ApiError } from "@/lib/errors";
import { assertValidSourcePdf, MAX_SOURCE_PDF_PAGES } from "./letter-external-pdf";

async function makePdf(pages: number): Promise<Buffer> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return Buffer.from(await doc.save());
}

describe("assertValidSourcePdf", () => {
  it("menerima PDF valid dengan sedikit halaman", async () => {
    const buf = await makePdf(2);
    await expect(assertValidSourcePdf(buf)).resolves.toEqual({ pageCount: 2 });
  });

  it("menolak non-PDF", async () => {
    await expect(assertValidSourcePdf(Buffer.from("not-a-pdf"))).rejects.toBeInstanceOf(ApiError);
    try {
      await assertValidSourcePdf(Buffer.from("%PDFx"));
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).code).toBe("INVALID_ATTACHMENT");
    }
  });

  it("menolak terlalu banyak halaman", async () => {
    const buf = await makePdf(MAX_SOURCE_PDF_PAGES + 1);
    try {
      await assertValidSourcePdf(buf);
      expect.fail("harusnya ditolak");
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).message).toMatch(/halaman/);
    }
  });
});
