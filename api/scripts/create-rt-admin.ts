// Membuat akun pengurus RT dari server (CLI).
// Pemakaian:
//   npm run rt-admin:create -- --rt "RT 02" --position KETUA --name "Ketua RT 02" --username ketua.rt02 --phone 081234567802
// Password: env RT_ADMIN_PASSWORD (non-interaktif) atau ditanyakan di terminal.
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { SYSTEM_ACTOR } from "@/lib/audit";
import type { AuthUser } from "@/lib/rbac";
import { createRtAdminSchema } from "@/modules/rt-admins/rt-admin.schema";
import { createRtAdmin } from "@/modules/rt-admins/rt-admin.service";

const { values: flags } = parseArgs({
  options: {
    rt: { type: "string" },
    position: { type: "string" },
    name: { type: "string" },
    username: { type: "string" },
    phone: { type: "string" },
    email: { type: "string" },
  },
});

/** Actor CLI sebagai Ketua RW penuh agar assertCanManageRtTeam lolos. */
const CLI_RW: AuthUser = {
  id: "00000000-0000-4000-8000-cli000000001",
  sessionId: "cli",
  name: "CLI",
  role: "RW_ADMIN",
  rtId: null,
  position: "KETUA",
  title: null,
  permissions: new Set(),
  mustChangePassword: false,
  householdId: null,
};

let muted = false;
const output = new Writable({
  write(chunk, _enc, cb) {
    if (!muted) process.stdout.write(chunk);
    cb();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });

async function ask(label: string, preset?: string) {
  if (preset) return preset;
  return (await rl.question(`${label}: `)).trim();
}

async function askSecret(label: string) {
  process.stdout.write(`${label}: `);
  muted = true;
  const answer = await rl.question("");
  muted = false;
  process.stdout.write("\n");
  return answer;
}

async function main() {
  console.log("Buat akun pengurus RT\n");
  const rtCode = await ask('Kode RT (mis. "RT 02")', flags.rt);
  const position = (await ask("Jabatan (KETUA|SEKRETARIS|BENDAHARA)", flags.position || "KETUA")).toUpperCase();
  const name = await ask("Nama lengkap", flags.name);
  const username = await ask("Username", flags.username);
  const phone = await ask("Nomor HP/WA", flags.phone);
  const email = (await ask("Email (opsional, Enter untuk lewati)", flags.email)) || undefined;

  let password = process.env.RT_ADMIN_PASSWORD;
  if (!password) {
    password = await askSecret("Password (min. 8, huruf + angka)");
    if ((await askSecret("Ulangi password")) !== password) throw new Error("Password tidak sama.");
  }

  const rt = await prisma.rt.findFirst({
    where: { code: rtCode, deletedAt: null },
    select: { id: true, code: true },
  });
  if (!rt) throw new Error(`RT "${rtCode}" tidak ditemukan. Pastikan wilayah sudah dibuat di Setting → Wilayah.`);

  const input = createRtAdminSchema.parse({
    rtId: rt.id,
    position,
    name,
    username,
    phone,
    email,
    password,
  });
  const admin = await createRtAdmin(CLI_RW, input, SYSTEM_ACTOR);
  console.log(
    `\n✓ Pengurus ${rt.code} dibuat: ${admin.name} (${admin.username}, ${admin.phone}, ${admin.position}).` +
      `\n  Login pertama wajib ganti password (mustChangePassword).`,
  );
}

main()
  .catch((err) => {
    if (err instanceof ZodError) {
      console.error("\n✗ Isian tidak valid:");
      for (const issue of err.issues) console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
    } else if (err instanceof ApiError) {
      console.error(`\n✗ ${err.message}`);
    } else {
      console.error(`\n✗ ${err instanceof Error ? err.message : err}`);
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await prisma.$disconnect();
  });
