import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireWarga } from "@/lib/auth/warga";
import { parseBody } from "@/lib/validation";
import { deviceSchema, removeDeviceSchema } from "@/modules/warga/warga.schema";
import { registerDevice, removeDevice } from "@/modules/notifications/notification.service";

// POST /api/v1/warga/devices — { token, platform: ANDROID|IOS|WEB }. Daftarkan token FCM setelah login & saat token berganti.
// Perangkat terikat ke sesi login: setelah logout / password direset, perangkat tidak lagi menerima push.
export const POST = handler(async (req) => {
  // Boleh sebelum ganti password awal agar login → layar wajib ganti tidak kena 403 FCM.
  const warga = await requireWarga(req, { allowUnverified: true, allowPendingPasswordChange: true });
  const { token, platform } = await parseBody(req, deviceSchema);
  return NextResponse.json(await registerDevice(warga, token, platform));
});

// DELETE /api/v1/warga/devices — { token }. Panggil sebelum logout atau saat notifikasi dimatikan di perangkat.
export const DELETE = handler(async (req) => {
  const warga = await requireWarga(req, { allowUnverified: true, allowPendingPasswordChange: true });
  const { token } = await parseBody(req, removeDeviceSchema);
  await removeDevice(warga, token);
  return new NextResponse(null, { status: 204 });
});
