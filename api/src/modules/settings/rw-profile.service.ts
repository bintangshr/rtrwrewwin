import type { Prisma, Rw } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import type { UpdateRwProfileInput } from "./rw-profile.schema";

// Setting → Profil RW. Data ini dipakai di kop surat dan aplikasi warga.

type Db = Prisma.TransactionClient | typeof prisma;

/** Sistem melayani satu RW. */
export async function currentRw(db: Db = prisma): Promise<Rw> {
  const rw = await db.rw.findFirst({ orderBy: { createdAt: "asc" } });
  if (!rw) throw errors.notFound("Data RW belum diatur.");
  return rw;
}

export type Kop = { title: string; region: string; contact: string };

/**
 * Kop surat dari profil RW, mis.
 *   RUKUN WARGA 08
 *   KELURAHAN SUKAMAJU · KECAMATAN CILODONG · KOTA DEPOK
 *   Sekretariat: Balai Warga RW 08, Jl. Dahlia No. 1 · 0812-3456-7890
 */
export function buildKop(rw: Pick<Rw, "name" | "kelurahan" | "kecamatan" | "kota" | "kotaType" | "address" | "phone" | "email">): Kop {
  const number = rw.name.replace(/\D/g, "").padStart(2, "0");
  const kotaPrefix = rw.kotaType === "KABUPATEN" ? "KABUPATEN" : "KOTA";
  return {
    title: `RUKUN WARGA ${number}`,
    region: [`KELURAHAN ${rw.kelurahan}`, `KECAMATAN ${rw.kecamatan}`, `${kotaPrefix} ${rw.kota}`].join(" · ").toUpperCase(),
    contact: [rw.address && `Sekretariat: ${rw.address}`, rw.phone && displayPhone(rw.phone), rw.email].filter(Boolean).join(" · "),
  };
}

/** +6281234567890 → 0812-3456-7890 (tampilan kop). */
function displayPhone(phone: string) {
  const local = phone.replace(/^\+62/, "0");
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

function view(rw: Rw) {
  return {
    id: rw.id,
    name: rw.name,
    kelurahan: rw.kelurahan,
    kecamatan: rw.kecamatan,
    kota: rw.kota,
    kotaType: rw.kotaType,
    address: rw.address,
    phone: rw.phone,
    email: rw.email,
    hasLogo: Boolean(rw.logoKey),
    hasStamp: Boolean(rw.stampKey),
    kop: buildKop(rw),
    updatedAt: rw.updatedAt,
  };
}

export async function getRwProfile() {
  return view(await currentRw());
}

export async function updateRwProfile(input: UpdateRwProfileInput, actor: Actor) {
  const updated = await prisma.$transaction(async (tx) => {
    const rw = await currentRw(tx);
    const r = await tx.rw.update({ where: { id: rw.id }, data: input });
    await audit(actor, "RW_PROFILE_UPDATE", "rw", rw.id, { fields: Object.keys(input) }, tx);
    return r;
  });
  return view(updated);
}

/** Ganti logo RW; logo lama dihapus setelah yang baru tersimpan. */
export async function setRwLogo(image: Buffer, actor: Actor) {
  const rw = await currentRw();
  const logoKey = await putPrivateFile("logo", image);
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const r = await tx.rw.update({ where: { id: rw.id }, data: { logoKey } });
      await audit(actor, "RW_LOGO_SET", "rw", rw.id, undefined, tx);
      return r;
    });
    if (rw.logoKey) await deletePrivateFile(rw.logoKey);
    return view(updated);
  } catch (err) {
    await deletePrivateFile(logoKey);
    throw err;
  }
}

export async function readRwLogo() {
  const rw = await currentRw();
  if (!rw.logoKey) throw errors.notFound("Logo RW belum diunggah.");
  return getPrivateFile(rw.logoKey);
}
