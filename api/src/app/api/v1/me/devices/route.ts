import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseBody } from "@/lib/validation";
import { deviceSchema, removeDeviceSchema } from "@/modules/warga/warga.schema";
import { registerStaffDevice, removeStaffDevice } from "@/modules/notifications/staff-notification.service";

// POST /api/v1/me/devices — { token, platform: ANDROID|IOS|WEB }. Token FCM aplikasi mode pengurus; terikat ke sesi login.
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const { token, platform } = await parseBody(req, deviceSchema);
  return NextResponse.json(await registerStaffDevice(user, token, platform));
});

// DELETE /api/v1/me/devices — { token }. Panggil sebelum logout / saat notifikasi dimatikan.
export const DELETE = handler(async (req) => {
  const user = await requireUser(req);
  const { token } = await parseBody(req, removeDeviceSchema);
  await removeStaffDevice(user, token);
  return new NextResponse(null, { status: 204 });
});
