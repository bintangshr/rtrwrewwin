import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, errors, uniqueViolation } from "@/lib/errors";
import { audit, type Actor } from "@/lib/audit";
import { decrypt, encrypt, maskId, nikHash } from "@/lib/crypto";
import { hashPassword } from "@/lib/auth/password";
import { assertNotOwnHousehold, rtScope, type AuthUser } from "@/lib/rbac";
import { deletePrivateFile, getPrivateFile, putPrivateFile } from "@/lib/storage";
import { detectImageType, type ImageType } from "@/lib/image";
import { completeResetRequests } from "@/modules/warga/password-reset.service";
import { notifyHousehold } from "@/modules/notifications/notification.service";
import { fireAndForget, notifyStaff, rtManagerIds, rwStaffIds } from "@/modules/notifications/staff-notification.service";
import type { CreateHouseholdInput, ListHouseholdsQuery, MembersInput, MoveHouseholdInput, RegisterInput, UpdateHouseholdInput } from "./household.schema";
import { recognizedHousehold } from "./household.scope";
import { currentPeriod, periodOf, todayWib } from "@/modules/finance/period";

// Data Warga. Data KK disiapkan pengurus (NIK sebagai kunci) atau dibuat dari pendaftaran di aplikasi warga
// yang menunggu persetujuan RT; warga melengkapi sisanya lewat aplikasi.
// NIK & No. KK disimpan terenkripsi; API selalu mengembalikan versi tersamar kecuali endpoint identitas.

type Tx = Prisma.TransactionClient;

const toDuplicate = (err: unknown) => uniqueViolation(err, { nikHash: "NIK", phone: "Nomor HP" });

// ───────────── Bentuk response ─────────────

const householdInclude = {
  rt: { select: { id: true, code: true } },
  members: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
  rentals: { orderBy: { endDate: "desc" }, take: 1 },
    account: { select: { active: true, mustChangePassword: true, lastLoginAt: true, createdAt: true, approval: true, rejectReason: true, reviewedAt: true, pendingPhone: true } },
} satisfies Prisma.HouseholdInclude;

type HouseholdRow = Prisma.HouseholdGetPayload<{ include: typeof householdInclude }>;

export const COMPLETENESS_LABELS = {
  kkNumber: "No. KK",
  houseNo: "No. rumah",
  residenceStatus: "Status tinggal",
  rental: "Data kontrak (pemilik & tanggal berakhir)",
  ktp: "Foto KTP kepala keluarga",
} as const;
type MissingKey = keyof typeof COMPLETENESS_LABELS;

/** Isian wajib yang belum dilengkapi. */
function completeness(h: HouseholdRow) {
  const missing: MissingKey[] = [];
  if (!h.kkNumberEnc) missing.push("kkNumber");
  if (!h.houseNo) missing.push("houseNo");
  if (!h.residenceStatus) missing.push("residenceStatus");
  if (h.residenceStatus === "RENTED" && h.rentals.length === 0) missing.push("rental");
  if (!h.ktpKey) missing.push("ktp");
  return { complete: missing.length === 0, missing: missing.map((key) => ({ key, label: COMPLETENESS_LABELS[key] })) };
}

/** Filter Prisma setara `completeness().complete`, untuk filter daftar. */
const completeWhere: Prisma.HouseholdWhereInput = {
  kkNumberEnc: { not: null },
  houseNo: { not: null },
  ktpKey: { not: null },
  OR: [{ residenceStatus: "OWNED" }, { residenceStatus: "RENTED", rentals: { some: {} } }],
};

const dateOnly = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);

function toListItem(h: HouseholdRow) {
  return {
    id: h.id,
    rt: h.rt,
    headName: h.headName,
    nikMasked: maskId(decrypt(h.headNikEnc)),
    phone: h.phone,
    houseNo: h.houseNo,
    street: h.street,
    residenceStatus: h.residenceStatus,
    memberCount: h.members.length + 1, // jumlah jiwa = kepala keluarga + anggota
    status: h.status,
    /** STAFF = disiapkan pengurus; SELF = dibuat dari pendaftaran aplikasi. */
    registeredVia: h.registeredVia,
    completeness: completeness(h),
    account: h.account,
    createdAt: h.createdAt,
  };
}

function toDetail(h: HouseholdRow) {
  const rental = h.rentals[0];
  return {
    ...toListItem(h),
    kkNumberMasked: h.kkNumberEnc ? maskId(decrypt(h.kkNumberEnc)) : null,
    headDob: dateOnly(h.headDob),
    job: h.job,
    hasKtp: Boolean(h.ktpKey),
    members: h.members.map((m) => ({
      id: m.id,
      name: m.name,
      relation: m.relation,
      dob: dateOnly(m.dob),
      // Anak ke-berapa (urutan di antara anggota berstatus anak); null untuk selain anak.
      childNo: m.relation === "CHILD" ? h.members.filter((x) => x.relation === "CHILD").indexOf(m) + 1 : null,
    })),
    rental: rental
      ? {
          ownerName: rental.ownerName,
          ownerPhone: rental.ownerPhone,
          startDate: dateOnly(rental.startDate),
          endDate: dateOnly(rental.endDate),
        }
      : null,
    movedAt: dateOnly(h.movedAt),
    moveNote: h.moveNote,
    updatedAt: h.updatedAt,
  };
}

export type HouseholdDetail = ReturnType<typeof toDetail>;

/** Profil aplikasi warga: klaim KK pengurus yang masih PENDING tidak mendapat data pengurus. */
export function toWargaHousehold(h: HouseholdRow): HouseholdDetail | Record<string, unknown> {
  const detail = toDetail(h);
  if (!isStaffClaimPending(h)) return detail;
  return {
    id: h.id,
    rt: h.rt,
    headName: h.headName,
    nikMasked: detail.nikMasked,
    phone: null,
    houseNo: null,
    street: null,
    residenceStatus: null,
    memberCount: 1,
    status: h.status,
    registeredVia: h.registeredVia,
    completeness: { complete: false, missing: [] },
    account: h.account,
    createdAt: h.createdAt,
    kkNumberMasked: null,
    headDob: null,
    job: null,
    hasKtp: false,
    members: [],
    rental: null,
    movedAt: null,
    moveNote: null,
    updatedAt: h.updatedAt,
    claimPending: true,
  };
}

// ───────────── Baca (pengurus) ─────────────

export async function listHouseholds(user: AuthUser, query: ListHouseholdsQuery) {
  const scope = rtScope(user);
  const and: Prisma.HouseholdWhereInput[] = [];
  if (query.q) {
    const digits = query.q.replace(/\D/g, "");
    and.push(
      digits.length === 16
        ? { nikHash: nikHash(digits) } // NIK lengkap → cocokkan lewat hash, tanpa dekripsi
        : {
            OR: [
              { headName: { contains: query.q, mode: "insensitive" } },
              { houseNo: { contains: query.q, mode: "insensitive" } },
            ],
          },
    );
  }
  // Pendaftaran aplikasi yang menunggu/ditolak hanya muncul lewat filter registration=PENDING.
  and.push(query.registration === "PENDING" ? { account: { approval: "PENDING" } } : recognizedHousehold);
  if (query.activated === true) and.push({ account: { isNot: null } });
  if (query.activated === false) and.push({ account: { is: null } });
  if (query.complete === true) and.push(completeWhere);
  if (query.complete === false) and.push({ NOT: completeWhere });

  const where: Prisma.HouseholdWhereInput = {
    deletedAt: null,
    status: query.status,
    // Admin RT selalu dibatasi ke RT-nya, filter rtId dari query diabaikan.
    ...(scope.rtId ? { rtId: scope.rtId } : query.rtId && { rtId: query.rtId }),
    ...(and.length && { AND: and }),
  };

  const [rows, total] = await prisma.$transaction([
    prisma.household.findMany({
      where,
      include: householdInclude,
      orderBy: [{ rt: { code: "asc" } }, { houseNo: "asc" }, { headName: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.household.count({ where }),
  ]);

  return { data: rows.map(toListItem), meta: { page: query.page, pageSize: query.pageSize, total } };
}

export async function getHousehold(user: AuthUser, id: string): Promise<HouseholdDetail> {
  return toDetail(await findScoped(prisma, user, id));
}

/** NIK & No. KK lengkap — hanya untuk yang berizin, dan setiap akses dicatat. */
export async function getHouseholdIdentity(user: AuthUser, id: string, actor: Actor) {
  const h = await findScoped(prisma, user, id);
  await audit(actor, "HOUSEHOLD_IDENTITY_VIEW", "household", id);
  return {
    id: h.id,
    headName: h.headName,
    nik: decrypt(h.headNikEnc),
    kkNumber: h.kkNumberEnc ? decrypt(h.kkNumberEnc) : null,
  };
}

// ───────────── Tulis (pengurus: Admin RW, Ketua/Sekretaris RT) ─────────────

/** RT tujuan data baru: pengurus RT selalu RT-nya sendiri; Admin RW wajib memilih RT yang ada. */
export async function resolveTargetRt(db: Tx | typeof prisma, user: AuthUser, rtId: string | undefined) {
  if (user.role === "RT_ADMIN") {
    if (rtId && rtId !== user.rtId) throw errors.forbidden("Anda hanya dapat mengelola data warga di RT sendiri.");
    return user.rtId!;
  }
  if (!rtId) throw new ApiError(422, "VALIDATION_ERROR", "rtId: RT wajib dipilih.", [{ path: "rtId", message: "RT wajib dipilih." }]);
  const rt = await db.rt.findFirst({ where: { id: rtId, deletedAt: null }, select: { id: true } });
  if (!rt) throw new ApiError(422, "RT_NOT_FOUND", "RT tidak ditemukan.");
  return rt.id;
}

/**
 * Siapkan data KK baru. Akun aplikasi dibuat hanya bila No. HP + password awal diisi (wajib diganti saat login pertama);
 * tanpa itu warga mendaftar sendiri di aplikasi dan akunnya dihubungkan lewat NIK.
 */
export async function createHousehold(user: AuthUser, input: CreateHouseholdInput, actor: Actor) {
  const passwordHash = input.password ? await hashPassword(input.password) : null;
  try {
    const created = await prisma.$transaction(async (tx) => {
      const rtId = await resolveTargetRt(tx, user, input.rtId);
      const h = await tx.household.create({
        data: {
          rtId,
          headName: input.headName,
          headNikEnc: encrypt(input.nik),
          nikHash: nikHash(input.nik),
          ...(input.kkNumber && { kkNumberEnc: encrypt(input.kkNumber) }),
          houseNo: input.houseNo || null,
          street: input.street || null,
          phone: input.phone ?? null,
          createdById: user.id,
          ...(passwordHash && { account: { create: { passwordHash, mustChangePassword: true } } }),
          ...(input.members?.length ? { members: { create: input.members.map((m, position) => ({ name: m.name, relation: m.relation, dob: m.dob, position })) } } : {}),
        },
        include: householdInclude,
      });
      await audit(actor, "HOUSEHOLD_CREATE", "household", h.id, { rtId, members: input.members?.length ?? 0, account: Boolean(passwordHash) }, tx);
      return h;
    });
    return toDetail(created);
  } catch (err) {
    throw toDuplicate(err);
  }
}

export async function updateHouseholdByStaff(user: AuthUser, id: string, input: UpdateHouseholdInput, actor: Actor) {
  return updateHousehold(id, input, actor, (tx) => findScoped(tx, user, id));
}

export async function replaceMembersByStaff(user: AuthUser, id: string, input: MembersInput, actor: Actor) {
  return replaceMembers(id, input, actor, (tx) => findScoped(tx, user, id));
}

export async function setKtpByStaff(user: AuthUser, id: string, image: Buffer, actor: Actor) {
  return setKtp(id, image, actor, (tx) => findScoped(tx, user, id));
}

export async function readKtpByStaff(user: AuthUser, id: string, actor: Actor, download = false) {
  const h = await findScoped(prisma, user, id);
  await audit(actor, "HOUSEHOLD_KTP_VIEW", "household", id, download ? { download: true } : undefined);
  return { ...(await readKtp(h)), headName: h.headName };
}

/** Tandai pindah: data diarsipkan (bukan dihapus), akun warga dinonaktifkan. */
export async function moveHousehold(user: AuthUser, id: string, input: MoveHouseholdInput, actor: Actor) {
  const moved = await prisma.$transaction(async (tx) => {
    const h = await findScoped(tx, user, id);
    assertActive(h);
    await disableAccount(tx, id);
    const movedAt = input.movedAt ?? todayWib();
    if (movedAt > todayWib()) throw new ApiError(422, "FUTURE_DATE", "Tanggal pindah tidak boleh di masa depan.");
    if (periodOf(movedAt, true) < currentPeriod()) {
      throw new ApiError(422, "MOVE_BACKDATE", "Tanggal pindah tidak boleh mundur ke bulan yang sudah ditagih. Gunakan bulan berjalan.");
    }
    const updated = await tx.household.update({
      where: { id },
      data: { status: "MOVED", movedAt, moveNote: input.note },
      include: householdInclude,
    });
    await audit(actor, "HOUSEHOLD_MOVE", "household", id, { note: input.note }, tx);
    return updated;
  });
  return toDetail(moved);
}

/**
 * Hapus (soft delete) — untuk data yang salah input. Warga yang pindah sebaiknya pakai "tandai pindah".
 * NIK & no. HP dibebaskan agar bisa didaftarkan ulang dengan benar.
 */
export async function deleteHousehold(user: AuthUser, id: string, actor: Actor) {
  const ktpKey = await prisma.$transaction(async (tx) => {
    const h = await findScoped(tx, user, id);
    await disableAccount(tx, id);
    const suffix = `#deleted-${id.slice(0, 8)}`;
    await tx.household.update({
      where: { id },
      data: { deletedAt: new Date(), nikHash: `${h.nikHash}${suffix}`, phone: h.phone && `${h.phone}${suffix}`, ktpKey: null },
    });
    await audit(actor, "HOUSEHOLD_DELETE", "household", id, { headName: h.headName, rtId: h.rtId }, tx);
    return h.ktpKey;
  });
  // Foto KTP data yang salah input tidak perlu disimpan (minimisasi data, UU PDP).
  if (ktpKey) await deletePrivateFile(ktpKey);
}

/** RT mengatur password baru akun warga (mis. warga lupa password); warga wajib menggantinya lagi. */
export async function resetWargaPassword(user: AuthUser, id: string, password: string, actor: Actor) {
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    const h = await findScoped(tx, user, id);
    assertActive(h);
    if (!h.account) throw new ApiError(422, "NO_ACCOUNT", "Warga ini belum punya akun aplikasi.");
    await tx.wargaAccount.update({
      where: { householdId: id },
      data: { passwordHash, mustChangePassword: true, active: true },
    });
    await revokeWargaSessions(tx, id);
    // Permintaan "lupa password" dari aplikasi untuk KK ini otomatis selesai.
    await completeResetRequests(tx, id, user.id);
    await audit(actor, "WARGA_PASSWORD_RESET", "household", id, undefined, tx);
  });
}

// ───────────── Tulis (bersama: pengurus & warga) ─────────────

type Finder = (tx: Tx) => Promise<HouseholdRow>;

export async function updateHousehold(id: string, input: UpdateHouseholdInput, actor: Actor, find: Finder) {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const current = await find(tx);
      assertActive(current);

      const { rental, kkNumber, nik, ...fields } = input;
      // NIK dipakai untuk login & pencocokan pendaftaran: hanya bisa dibetulkan selama belum ada akun.
      const setNik = nik !== undefined && decrypt(current.headNikEnc) !== nik;
      if (setNik && current.account) {
        throw new ApiError(422, "NIK_LOCKED", "NIK tidak bisa diubah setelah warga punya akun aplikasi. Lepas akun terlebih dahulu bila NIK salah.");
      }
      const nextStatus = input.residenceStatus ?? current.residenceStatus;

      // status Kontrak wajib punya data kontrak; data kontrak hanya untuk status Kontrak.
      if (rental && nextStatus !== "RENTED") {
        throw new ApiError(422, "RENTAL_NOT_ALLOWED", "Data kontrak hanya diisi bila status tinggal = Kontrak (RENTED).");
      }
      const hasRental = rental !== undefined ? rental !== null : current.rentals.length > 0;
      if (nextStatus === "RENTED" && !hasRental) {
        throw new ApiError(422, "RENTAL_REQUIRED", "Status Kontrak wajib dilengkapi data pemilik dan tanggal berakhir kontrak.");
      }

      if (rental !== undefined || nextStatus === "OWNED") {
        await tx.rental.deleteMany({ where: { householdId: id } });
        if (rental && nextStatus === "RENTED") await tx.rental.create({ data: { householdId: id, ...rental } });
      }

      const h = await tx.household.update({
        where: { id },
        data: {
          ...fields,
          ...(kkNumber !== undefined && { kkNumberEnc: encrypt(kkNumber) }),
          ...(setNik && { headNikEnc: encrypt(nik), nikHash: nikHash(nik) }),
        },
        include: householdInclude,
      });
      await audit(actor, "HOUSEHOLD_UPDATE", "household", id, { fields: Object.keys(input) }, tx);
      return h;
    });
    return toDetail(updated);
  } catch (err) {
    throw toDuplicate(err);
  }
}

export async function replaceMembers(id: string, input: MembersInput, actor: Actor, find: Finder) {
  const updated = await prisma.$transaction(async (tx) => {
    assertActive(await find(tx));
    await tx.householdMember.deleteMany({ where: { householdId: id } });
    if (input.members.length) {
      await tx.householdMember.createMany({ data: input.members.map((m, position) => ({ ...m, position, householdId: id })) });
    }
    await audit(actor, "HOUSEHOLD_MEMBERS_SET", "household", id, { count: input.members.length }, tx);
    return tx.household.findUniqueOrThrow({ where: { id }, include: householdInclude });
  });
  return toDetail(updated);
}

/** Simpan foto KTP baru (terenkripsi); file lama dihapus setelah data tersimpan. */
export async function setKtp(id: string, image: Buffer, actor: Actor, find: Finder) {
  const newKey = await putPrivateFile("ktp", image);
  try {
    const { updated, oldKey } = await prisma.$transaction(async (tx) => {
      const current = await find(tx);
      assertActive(current);
      const h = await tx.household.update({ where: { id }, data: { ktpKey: newKey }, include: householdInclude });
      await audit(actor, "HOUSEHOLD_KTP_SET", "household", id, undefined, tx);
      return { updated: h, oldKey: current.ktpKey };
    });
    if (oldKey) await deletePrivateFile(oldKey);
    return toDetail(updated);
  } catch (err) {
    await deletePrivateFile(newKey); // jangan tinggalkan file yatim bila gagal
    throw err;
  }
}

export async function readKtp(h: { ktpKey: string | null }): Promise<{ buffer: Buffer; type: ImageType }> {
  if (!h.ktpKey) throw errors.notFound("Foto KTP belum diunggah.");
  const buffer = await getPrivateFile(h.ktpKey);
  return { buffer, type: detectImageType(buffer) ?? "image/jpeg" };
}

// ───────────── Helper ─────────────

/** Cari KK dalam cakupan pengguna. Di luar cakupan dijawab 404 agar keberadaannya tidak bocor. */
async function findScoped(db: Tx | typeof prisma, user: AuthUser, id: string) {
  const h = await db.household.findFirst({
    where: { id, deletedAt: null, ...rtScope(user) },
    include: householdInclude,
  });
  if (!h) throw errors.notFound("Data warga tidak ditemukan.");
  return h;
}

export async function findHouseholdForWarga(db: Tx | typeof prisma, householdId: string) {
  const h = await db.household.findFirst({ where: { id: householdId, deletedAt: null }, include: householdInclude });
  if (!h) throw errors.notFound("Data warga tidak ditemukan.");
  return h;
}

export const toHouseholdDetail = toDetail;

/** Kelengkapan data KK (dipakai modul Surat: pengajuan hanya bila data lengkap). */
export async function householdCompleteness(householdId: string) {
  return completeness(await findHouseholdForWarga(prisma, householdId));
}

function assertActive(h: { status: string }) {
  if (h.status !== "ACTIVE") {
    throw new ApiError(422, "HOUSEHOLD_MOVED", "Data warga ini sudah ditandai pindah dan tidak bisa diubah.");
  }
}

async function disableAccount(tx: Tx, householdId: string) {
  await tx.wargaAccount.updateMany({ where: { householdId }, data: { active: false } });
  await revokeWargaSessions(tx, householdId);
}

async function revokeWargaSessions(tx: Tx, householdId: string) {
  await tx.wargaSession.updateMany({
    where: { account: { householdId }, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Lepas akun aplikasi (mis. dibuat orang yang salah, atau warga ganti nomor): akun, sesi & perangkat dihapus,
 * No. HP dikosongkan. Data KK tetap; warga bisa mendaftar ulang dari aplikasi.
 */
export async function removeWargaAccount(user: AuthUser, id: string, actor: Actor) {
  const updated = await prisma.$transaction(async (tx) => {
    const h = await findScoped(tx, user, id);
    if (!h.account) throw new ApiError(422, "NO_ACCOUNT", "Warga ini belum punya akun aplikasi.");
    await tx.wargaAccount.delete({ where: { householdId: id } });
    await tx.passwordResetRequest.deleteMany({ where: { householdId: id, status: "PENDING" } });
    const row = await tx.household.update({ where: { id }, data: { phone: null }, include: householdInclude });
    await audit(actor, "WARGA_ACCOUNT_REMOVE", "household", id, { phone: h.phone }, tx);
    return row;
  });
  return toDetail(updated);
}

// ───────────── Daftar dari aplikasi warga & persetujuan RT ─────────────

/** Satu pesan untuk semua gagal daftar — hindari enumerasi NIK/HP/RT. */
const REGISTRATION_BLOCKED = () =>
  new ApiError(
    409,
    "REGISTRATION_NOT_ALLOWED",
    "Data ini tidak bisa dipakai untuk daftar baru. Jika Anda sudah punya akun, silakan masuk atau minta reset password ke pengurus RT. Jika merasa belum pernah daftar, hubungi pengurus RT/RW.",
  );

/** Klaim KK yang disiapkan pengurus: jangan bocorkan KTP, anggota, kontrak, atau No. HP pengurus sebelum RT menyetujui. */
export function isStaffClaimPending(h: { registeredVia: string; account?: { approval?: string | null } | null }) {
  return h.registeredVia === "STAFF" && h.account?.approval === "PENDING";
}

export function assertWargaMayEditHousehold(h: { registeredVia: string; account?: { approval?: string | null } | null }) {
  if (isStaffClaimPending(h)) {
    throw new ApiError(
      403,
      "VERIFICATION_PENDING",
      "Pendaftaran Anda menunggu persetujuan pengurus RT. Data keluarga dari pengurus belum bisa dilihat atau diubah.",
    );
  }
}

/**
 * Daftar dari aplikasi: akun langsung bisa login (password buatan sendiri) tetapi menunggu persetujuan RT.
 *  • NIK sudah disiapkan pengurus & belum punya akun → akun dihubungkan ke data tersebut (RT harus sama).
 *  • NIK belum ada → data KK baru dibuat dari isian pendaftaran.
 *  • Pendaftaran yang pernah ditolak boleh mendaftar ulang (akun lama diganti). Bila data KK-nya dulu dibuat
 *    dari pendaftaran itu, isian lamanya (data KK, anggota, sewa, foto KTP, notifikasi) dihapus: belum pernah
 *    diverifikasi & pendaftar baru belum tentu orang yang sama.
 */
export async function registerFromApp(input: RegisterInput, actor: Actor) {
  const passwordHash = await hashPassword(input.password);
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const rt = await tx.rt.findFirst({ where: { id: input.rtId, deletedAt: null }, select: { id: true } });
        if (!rt) throw new ApiError(422, "RT_NOT_FOUND", "RT tidak ditemukan.");

        // No. HP milik pendaftaran yang ditolak dibebaskan agar bisa dipakai lagi.
        const phoneOwner = await tx.household.findFirst({ where: { phone: input.phone }, select: { id: true, account: { select: { approval: true } } } });
        if (phoneOwner?.account?.approval === "REJECTED") await tx.household.update({ where: { id: phoneOwner.id }, data: { phone: null } });
        const pendingPhoneOwner = await tx.wargaAccount.findFirst({ where: { pendingPhone: input.phone }, select: { id: true, approval: true } });
        if (pendingPhoneOwner?.approval === "REJECTED") await tx.wargaAccount.update({ where: { id: pendingPhoneOwner.id }, data: { pendingPhone: null } });

        const existing = await tx.household.findFirst({
          where: { nikHash: nikHash(input.nik), deletedAt: null },
          select: { id: true, rtId: true, status: true, registeredVia: true, ktpKey: true, account: { select: { approval: true } } },
        });
        let householdId: string;
        let staleKtpKey: string | null = null;
        let matched = false;
        if (existing) {
          if (existing.account && existing.account.approval !== "REJECTED") throw REGISTRATION_BLOCKED();
          if (existing.status !== "ACTIVE") throw REGISTRATION_BLOCKED();
          if (existing.registeredVia === "STAFF" && existing.rtId !== input.rtId) throw REGISTRATION_BLOCKED();
          if (existing.account) await tx.wargaAccount.delete({ where: { householdId: existing.id } });
          const fromRejectedSelf = existing.registeredVia === "SELF";
          if (fromRejectedSelf) {
            await tx.householdMember.deleteMany({ where: { householdId: existing.id } });
            await tx.rental.deleteMany({ where: { householdId: existing.id } });
            await tx.wargaNotification.deleteMany({ where: { householdId: existing.id } });
            await tx.passwordResetRequest.deleteMany({ where: { householdId: existing.id } });
            staleKtpKey = existing.ktpKey;
          }
          await tx.household.update({
            where: { id: existing.id },
            data: {
              // Data dari pendaftaran sebelumnya (ditolak) diganti isian baru. Klaim KK pengurus tidak menimpa
              // apa pun, termasuk No. HP (disimpan di pendingPhone sampai RT menyetujui).
              ...(fromRejectedSelf && {
                phone: input.phone,
                headName: input.headName,
                rtId: input.rtId,
                kkNumberEnc: null,
                headDob: null,
                job: null,
                houseNo: null,
                street: null,
                residenceStatus: null,
                ktpKey: null,
              }),
            },
          });
          householdId = existing.id;
          matched = existing.registeredVia === "STAFF";
        } else {
          const h = await tx.household.create({
            data: { rtId: input.rtId, headName: input.headName, headNikEnc: encrypt(input.nik), nikHash: nikHash(input.nik), phone: input.phone, registeredVia: "SELF" },
          });
          householdId = h.id;
        }
        const account = await tx.wargaAccount.create({
          data: {
            householdId,
            passwordHash,
            mustChangePassword: false,
            approval: "PENDING",
            ...(matched && { pendingPhone: input.phone }),
          },
          select: { id: true },
        });
        await audit(actor, "WARGA_REGISTER", "household", householdId, { rtId: input.rtId, matchedStaffData: matched }, tx);
        return { householdId, accountId: account.id, staleKtpKey };
      },
      { isolationLevel: "Serializable" },
    );
    if (result.staleKtpKey) await deletePrivateFile(result.staleKtpKey);
    fireAndForget(async () => {
      const rt = await prisma.rt.findUniqueOrThrow({ where: { id: input.rtId }, select: { code: true } });
      await notifyStaff([...(await rtManagerIds(input.rtId)), ...(await rwStaffIds(["FULL"]))], {
        type: "REGISTRATION_NEW",
        title: "Pendaftaran warga baru",
        body: `${input.headName} (${rt.code}) mendaftar dari aplikasi dan menunggu persetujuan.`,
        refId: result.householdId,
      });
    });
    return { householdId: result.householdId, accountId: result.accountId };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && (err.code === "P2002" || err.code === "P2034")) {
      throw REGISTRATION_BLOCKED();
    }
    throw err;
  }
}

async function findPendingRegistration(tx: Tx, user: AuthUser, id: string) {
  const h = await findScoped(tx, user, id);
  assertNotOwnHousehold(user, h.id);
  if (h.account?.approval !== "PENDING") throw new ApiError(422, "NOT_PENDING", "Tidak ada pendaftaran yang menunggu persetujuan untuk warga ini.");
  return h;
}

/** Setujui pendaftaran: semua fitur aplikasi terbuka. */
export async function approveRegistration(user: AuthUser, id: string, actor: Actor) {
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const h = await findPendingRegistration(tx, user, id);
      assertActive(h);
      const now = new Date();

      // Pindahkan pendingPhone → phone dulu (sebelum clear), dengan cek unik yang jelas.
      if (h.account?.pendingPhone) {
        const phone = h.account.pendingPhone;
        const clash = await tx.household.findFirst({
          where: { phone, id: { not: id }, deletedAt: null },
          select: { id: true, headName: true, account: { select: { approval: true } } },
        });
        if (clash) {
          if (clash.account?.approval === "REJECTED") {
            await tx.household.update({ where: { id: clash.id }, data: { phone: null } });
          } else {
            throw new ApiError(
              409,
              "PHONE_IN_USE",
              `No. HP pendaftar sudah dipakai KK lain (${clash.headName}). Ubah No. HP di data warga tersebut, atau tolak pendaftaran ini.`,
              { field: "phone" },
            );
          }
        }
        await tx.household.update({ where: { id }, data: { phone } });
      }

      const { count } = await tx.wargaAccount.updateMany({
        where: { householdId: id, approval: "PENDING" },
        data: { approval: "APPROVED", reviewedAt: now, reviewedById: user.id, rejectReason: null, pendingPhone: null },
      });
      if (count === 0) throw errors.conflict("Pendaftaran sudah diproses orang lain. Muat ulang lalu coba lagi.");

      const row = await tx.household.update({
        where: { id },
        data: h.registeredVia === "SELF" && !h.approvedAt ? { approvedAt: now } : {},
        include: householdInclude,
      });
      await audit(actor, "WARGA_REGISTRATION_APPROVE", "household", id, { headName: h.headName }, tx);
      return row;
    });
    await notifyHousehold(id, {
      type: "ACCOUNT",
      title: "Pendaftaran disetujui",
      body: `Akun Anda sudah disetujui pengurus ${updated.rt.code}. Semua fitur aplikasi kini bisa digunakan.`,
    });
    return toDetail(updated);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const dup = toDuplicate(err);
    if (dup instanceof ApiError) {
      throw new ApiError(
        409,
        "PHONE_IN_USE",
        "No. HP pendaftar sudah dipakai KK lain. Ubah No. HP di data warga yang bentrok, atau tolak pendaftaran ini.",
        { field: "phone" },
      );
    }
    throw err;
  }
}

/** Tolak pendaftaran (mis. bukan warga RT ini): sesi dicabut, alasan tampil saat login, warga boleh daftar ulang. */
export async function rejectRegistration(user: AuthUser, id: string, reason: string, actor: Actor) {
  const updated = await prisma.$transaction(async (tx) => {
    const h = await findPendingRegistration(tx, user, id);
    const { count } = await tx.wargaAccount.updateMany({
      where: { householdId: id, approval: "PENDING" },
      data: { approval: "REJECTED", reviewedAt: new Date(), reviewedById: user.id, rejectReason: reason, pendingPhone: null },
    });
    if (count === 0) throw errors.conflict("Pendaftaran sudah diproses orang lain. Muat ulang lalu coba lagi.");
    await revokeWargaSessions(tx, id);
    await audit(actor, "WARGA_REGISTRATION_REJECT", "household", id, { headName: h.headName, reason }, tx);
    return tx.household.findUniqueOrThrow({ where: { id }, include: householdInclude });
  });
  return toDetail(updated);
}
