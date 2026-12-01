import { NextResponse } from "next/server";
import { handler } from "@/lib/errors";
import { requireUser } from "@/lib/auth/current-user";
import { parseQuery } from "@/lib/validation";
import { listLettersQuery } from "@/modules/letters/letter.schema";
import { listLetters } from "@/modules/letters/letter.service";

// GET /api/v1/letters?status=&mine=true&rtId=&q=&page=&pageSize=
// Admin RW: semua surat. Admin RT dengan izin "TTD surat": surat RT-nya. `mine=true` = menunggu tindakan saya.
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return NextResponse.json(await listLetters(user, parseQuery(req, listLettersQuery)));
});
