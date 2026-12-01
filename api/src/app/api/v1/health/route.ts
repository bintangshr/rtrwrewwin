import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET /api/v1/health — cek API dan koneksi database (untuk uptime monitor).
export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "ok",
      latencyMs: Date.now() - started,
      // Catatan ops: pasang uptime check HTTP 200 pada URL ini (mis. setiap 1 menit).
    });
  } catch {
    return NextResponse.json(
      { status: "error", database: "unreachable", latencyMs: Date.now() - started },
      { status: 503 },
    );
  }
}
