import { prisma } from "./prisma";
import { errors } from "./errors";
import { modulesFor, settingsSectionsFor, type AuthUser } from "./rbac";

/** Payload GET /me: profil, peran, RT, izin, dan modul yang tampil. */
export async function buildMe(auth: AuthUser) {
  const user = await prisma.user.findUnique({
    where: { id: auth.id },
    include: {
      rt: { include: { rw: true } },
      signatures: { where: { active: true }, take: 1 },
      household: { select: { id: true, headName: true, deletedAt: true, rt: { select: { id: true, code: true } } } },
    },
  });
  if (!user) throw errors.unauthorized();

  const rw = user.rt?.rw ?? (await prisma.rw.findFirst());

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    phone: user.phone,
    email: user.email,
    role: user.role,
    position: user.position,
    title: user.title,
    theme: user.theme,
    twoFaEnabled: user.twoFaEnabled,
    mustChangePassword: user.mustChangePassword,
    hasActiveSignature: user.signatures.length > 0,
    rw: rw ? { id: rw.id, name: rw.name, kelurahan: rw.kelurahan } : null,
    rt: user.rt ? { id: user.rt.id, code: user.rt.code, name: user.rt.name } : null,
    /** KK milik pengurus ini (pengurus yang juga warga) — aplikasi bisa menawarkan "Masuk juga sebagai warga". */
    household:
      user.household && !user.household.deletedAt
        ? { id: user.household.id, headName: user.household.headName, rt: { id: user.household.rt.id, code: user.household.rt.code } }
        : null,
    permissions: [...auth.permissions],
    modules: modulesFor(auth),
    settingsSections: settingsSectionsFor(auth),
  };
}
