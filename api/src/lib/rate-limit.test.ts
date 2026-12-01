import { describe, expect, it } from "vitest";
import { hit, reset } from "./rate-limit";

describe("hit", () => {
  it("memblokir setelah batas dan tidak memperpanjang window saat sudah diblok", () => {
    const key = `t-${Date.now()}`;
    expect(hit(key, 2, 60_000)).toBe(true);
    expect(hit(key, 2, 60_000)).toBe(true);
    expect(hit(key, 2, 60_000)).toBe(false);
    expect(hit(key, 2, 60_000)).toBe(false);
    reset(key);
  });
});
