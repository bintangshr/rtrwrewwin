// Membuat akun Admin RW langsung dari server (untuk akun pertama / pemulihan).
// Pemakaian:
//   npm run admin:create
//   npm run admin:create -- --name "Budi Santoso" --username budi.rw08 --phone 081234567890
// Password selalu ditanyakan tanpa ditampilkan (atau lewat env RW_ADMIN_PASSWORD untuk non-interaktif),
// sehingga tidak tersimpan di riwayat shell.
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { SYSTEM_ACTOR } from "@/lib/audit";
import { createRwAdminSchema } from "@/modules/rw-admins/rw-admin.schema";
import { createRwAdmin } from "@/modules/rw-admins/rw-admin.service";

const { values: flags } = parseArgs({
  options: {
    name: { type: "string" },
    username: { type: "string" },
    phone: { type: "string" },
    email: { type: "string" },
  },
});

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
  console.log("Buat akun Admin RW\n");
  const name = await ask("Nama lengkap", flags.name);
  const username = await ask("Username", flags.username);
  const phone = await ask("Nomor HP/WA", flags.phone);
  const email = (await ask("Email (opsional, Enter untuk lewati)", flags.email)) || undefined;

  let password = process.env.RW_ADMIN_PASSWORD;
  if (!password) {
    password = await askSecret("Password (min. 8, huruf + angka)");
    if ((await askSecret("Ulangi password")) !== password) throw new Error("Password tidak sama.");
  }

  const input = createRwAdminSchema.parse({ name, username, phone, email, password });
  const admin = await createRwAdmin(input, SYSTEM_ACTOR);
  console.log(`\n✓ Admin RW dibuat: ${admin.name} (${admin.username}, ${admin.phone}). Silakan login.`);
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
