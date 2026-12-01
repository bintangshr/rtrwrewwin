import { describe, expect, it } from "vitest";
import { addMonths, monthsBetween, periodOf, periodRange, todayWib } from "./period";

describe("period", () => {
  it("todayWib memakai tanggal WIB, bukan UTC", () => {
    // 2026-10-31 18:30 UTC = 2026-11-01 01:30 WIB
    expect(todayWib(new Date("2026-10-31T18:30:00Z")).toISOString()).toBe("2026-11-01T00:00:00.000Z");
  });

  it("periodOf membedakan kolom @db.Date dan waktu", () => {
    const d = new Date("2026-10-31T18:30:00Z");
    expect(periodOf(d)).toBe("2026-11");
    expect(periodOf(new Date("2026-10-31T00:00:00Z"), true)).toBe("2026-10");
  });

  it("addMonths melewati batas tahun", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });

  it("monthsBetween dan periodRange konsisten", () => {
    expect(monthsBetween("2026-11", "2027-02")).toBe(3);
    expect(periodRange("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});
