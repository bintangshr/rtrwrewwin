import { describe, expect, it } from "vitest";
import { firstKey, householdCount, stayOf } from "./due.engine";

describe("firstKey", () => {
  it("iuran tahunan mulai tahun jatuh tempo ≥ startPeriod", () => {
    expect(firstKey({ schedule: "YEARLY", startPeriod: "2026-10", dueMonth: 3 })).toBe("2027");
    expect(firstKey({ schedule: "YEARLY", startPeriod: "2026-01", dueMonth: 3 })).toBe("2026");
  });
});

describe("stayOf", () => {
  const d = (s: string) => new Date(s);
  const count = (h: Parameters<typeof stayOf>[0], month: string) => householdCount({ stays: new Map([["rt", [stayOf(h)]]]) }, "rt", month);
  const base = { createdAt: d("2026-08-05T03:00:00Z"), approvedAt: null, movedAt: null, deletedAt: null };

  it("KK dihapus berhenti ditagih mulai bulan dihapus, bulan sebelumnya tetap", () => {
    const h = { ...base, deletedAt: d("2026-10-19T03:00:00Z") };
    expect(count(h, "2026-09")).toBe(1);
    expect(count(h, "2026-10")).toBe(0);
  });

  it("KK dibuat & dihapus di bulan yang sama tidak pernah ditagih", () => {
    const h = { ...base, createdAt: d("2026-10-19T02:00:00Z"), deletedAt: d("2026-10-19T03:00:00Z") };
    expect(count(h, "2026-10")).toBe(0);
  });

  it("KK pindah masih ditagih di bulan pindah", () => {
    const h = { ...base, movedAt: d("2026-10-15") };
    expect(count(h, "2026-10")).toBe(1);
    expect(count(h, "2026-11")).toBe(0);
  });
});
