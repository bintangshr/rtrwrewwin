import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { clientIp } from "./request";

function req(headers: Record<string, string>) {
  return new NextRequest("http://localhost/api/v1/x", { headers });
}

describe("clientIp", () => {
  it("memakai X-Real-IP yang ditimpa proxy", () => {
    expect(clientIp(req({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.1.1.1, 10.0.0.1" }))).toBe("203.0.113.9");
  });

  it("mengambil hop terakhir X-Forwarded-For, bukan yang diisi klien", () => {
    expect(clientIp(req({ "x-forwarded-for": "8.8.8.8, 10.0.0.1" }))).toBe("10.0.0.1");
  });
});
