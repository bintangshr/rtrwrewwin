// Data awal development: RW 08, RT 01–08, izin default, dan akun pengurus.
// Aman dijalankan berulang (upsert).
import { PrismaClient, type Position, type Rt } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { DEFAULT_PERMISSIONS, PERMISSION_KEYS } from "../src/lib/rbac";
import { normalizePhone } from "../src/lib/validation";

const prisma = new PrismaClient();

const RW_ID = "00000000-0000-4000-8000-000000000008";
const POSITIONS: Position[] = ["KETUA", "SEKRETARIS", "BENDAHARA"];

async function main() {
  // Seed memakai password awal yang diketahui; tidak boleh dijalankan di production.
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seed tidak boleh dijalankan di production (akun memakai password awal yang diketahui).");
  }
  const password = process.env.SEED_DEFAULT_PASSWORD;
  if (!password) throw new Error("SEED_DEFAULT_PASSWORD belum diisi di .env");
  const passwordHash = await hashPassword(password);

  const rw = await prisma.rw.upsert({
    where: { id: RW_ID },
    update: {},
    create: {
      id: RW_ID,
      name: "RW 08",
      kelurahan: "Contoh",
      kecamatan: "Contoh",
      kota: "Contoh",
      address: "Balai Warga RW 08",
    },
  });

  const rts: Rt[] = [];
  for (let i = 1; i <= 8; i++) {
    const code = `RT ${String(i).padStart(2, "0")}`;
    const rt = await prisma.rt.upsert({
      where: { rwId_code: { rwId: rw.id, code } },
      update: {},
      create: { rwId: rw.id, code },
    });
    rts.push(rt);

    for (const position of POSITIONS) {
      for (const permissionKey of PERMISSION_KEYS) {
        await prisma.rtPermission.upsert({
          where: { rtId_position_permissionKey: { rtId: rt.id, position, permissionKey } },
          update: {},
          create: { rtId: rt.id, position, permissionKey, allowed: DEFAULT_PERMISSIONS[position].includes(permissionKey) },
        });
      }
    }
  }

  const users = [
    { username: "admin.rw08", name: "Ketua RW 08", phone: "081200000800", role: "RW_ADMIN" as const, rtId: null, position: "KETUA" as const },
    ...POSITIONS.map((position, idx) => ({
      username: `${position.toLowerCase()}.rt01`,
      name: `${position[0]}${position.slice(1).toLowerCase()} RT 01`,
      phone: `08120000010${idx + 1}`,
      role: "RT_ADMIN" as const,
      rtId: rts[0].id,
      position,
    })),
  ];

  for (const u of users) {
    const phone = normalizePhone(u.phone);
    await prisma.user.upsert({
      where: { username: u.username },
      update: { phone },
      // Wajib ganti password awal saat login pertama (password seed diketahui umum).
      create: { ...u, phone, passwordHash, mustChangePassword: true },
    });
  }

  console.log(`Seed selesai: ${rts.length} RT, ${users.length} akun (${users.map((u) => u.username).join(", ")}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
