import { describe, expect, it } from "vitest";
import { formatLetterNumber, letterNumberFormatSchema } from "./letter-number";

describe("letterNumberFormatSchema", () => {
  it("wajib memuat {no} dan {tahun}", () => {
    expect(letterNumberFormatSchema.safeParse("{no}/RW08/{bulan_romawi}").success).toBe(false);
    expect(letterNumberFormatSchema.safeParse("{no}/RW08/{bulan_romawi}/{tahun}").success).toBe(true);
  });

  it("mengisi token WIB", () => {
    expect(formatLetterNumber("{no}/RW08/{bulan_romawi}/{tahun}", { sequence: 7, date: new Date("2026-10-09T00:00:00Z") })).toBe(
      "007/RW08/X/2026",
    );
  });
});
