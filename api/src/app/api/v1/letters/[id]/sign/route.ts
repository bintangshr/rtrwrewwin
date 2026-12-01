import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { actorFrom } from "@/lib/audit";
import { parseBody, parseId } from "@/lib/validation";
import { signSchema } from "@/modules/letters/letter.schema";
import { signLetter } from "@/modules/letters/letter.service";

// POST /api/v1/letters/:id/sign — { version, placement? }.
// PDF eksternal wajib `placement` { nx, ny, page?, scale?, stamp? } (posisi digeser di pratinjau).
// `stamp` { nx, ny, scale? } = posisi cap RW (hanya dipakai saat RW menandatangani; tanpa ini cap di sebelah TTD).
// Surat template boleh mengirim `layout` { signature: { dxCm, dyCm, scale }, stamp? } — geser dari titik penanda
// [ttd_rt]/[ttd_rw]/[cap_rw] hasil pratinjau (GET /letters/:id/sign-preview). Tanpa layout: setelan bawaan RW.
// TTD RT atau RW sesuai tahap (RW: Ketua RW, atau Sekretaris RW a.n. Ketua); wajib punya tanda tangan aktif.
export const POST = handler<{ id: string }>(async (req, { params }) => {
  const user = await requireUser(req);
  const id = parseId((await params).id);
  const { version, placement, layout } = await parseBody(req, signSchema);
  return NextResponse.json(await signLetter(user, id, version, actorFrom(req, user.id), placement, layout));
});
