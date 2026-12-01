import { describe, expect, it } from "vitest";
import { fixTableWidths } from "./docx-images";

describe("fixTableWidths", () => {
  const table = (pr: string) => `<w:tbl><w:tblPr>${pr}</w:tblPr><w:tblGrid><w:gridCol w:w="4680"/><w:gridCol w:w="4680"/></w:tblGrid><w:tr/></w:tbl>`;

  it("tabel tanpa lebar diberi lebar tetap = jumlah kolom", () => {
    expect(fixTableWidths(table('<w:jc w:val="center"/>'))).toContain('<w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:jc');
  });

  it("tabel yang sudah punya lebar tidak diubah", () => {
    const t = table('<w:tblW w:w="5000" w:type="pct"/>');
    expect(fixTableWidths(t)).toBe(t);
  });
});
