import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { parseBody } from "@/lib/validation";
import { requireWarga } from "@/lib/auth/warga";
import { changePasswordSchema } from "@/modules/warga/warga.schema";
import { changeWargaPassword } from "@/modules/warga/warga.service";

// PUT /api/v1/warga/me/password — { currentPassword, newPassword }. Wajib setelah login pertama.
export const PUT = handler(async (req) => {
  const warga = await requireWarga(req, { allowPendingPasswordChange: true });
  const { currentPassword, newPassword } = await parseBody(req, changePasswordSchema);
  await changeWargaPassword(req, warga, currentPassword, newPassword);
  return new NextResponse(null, { status: 204 });
});
