import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { requestMeta } from "./request";

/**
 * Siapa yang melakukan aksi, dari mana. Dipakai service agar tidak bergantung pada objek request.
 * `id` = pengurus (users.id); untuk warga `id` null dan `wargaAccountId` diisi.
 */
export type Actor = { id: string | null; ip: string | null; userAgent: string | null; wargaAccountId?: string };

export function actorFrom(req: NextRequest, userId: string | null): Actor {
  return { id: userId, ...requestMeta(req) };
}

/** Actor untuk skrip CLI/seed yang dijalankan langsung di server. */
export const SYSTEM_ACTOR: Actor = { id: null, ip: null, userAgent: "cli" };

type Db = Prisma.TransactionClient | typeof prisma;

/** Catat aksi sensitif: login, akses data pribadi, TTD, perubahan izin, reset password. */
export async function audit(
  actor: Actor,
  action: string,
  entity: string,
  entityId?: string | null,
  meta?: Prisma.InputJsonValue,
  db: Db = prisma,
) {
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action,
      entity,
      entityId: entityId ?? null,
      meta: actor.wargaAccountId
        ? { ...(meta && typeof meta === "object" && !Array.isArray(meta) ? meta : {}), wargaAccountId: actor.wargaAccountId }
        : meta,
      ip: actor.ip,
      userAgent: actor.userAgent,
    },
  });
}
