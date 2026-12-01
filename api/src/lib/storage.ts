import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { decryptBuffer, encryptBuffer } from "./crypto";

// Penyimpanan file privat (foto KTP, lampiran, TTD) di folder lokal, terenkripsi AES-256-GCM.
// Folder ini di luar /public sehingga hanya bisa diakses lewat endpoint API yang memeriksa izin.
// TODO: ganti implementasi ke MinIO/S3 — pemanggil cukup memakai fungsi di file ini.

// Lokasi penyimpanan: STORAGE_DIR (absolut) bila diisi, selain itu <cwd>/storage.
// Memakai path absolut lewat env menghindari ketergantungan pada cwd saat start.
const ROOT = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : path.join(process.cwd(), "storage");

// Key selalu dibuat server (prefix tetap + UUID), tidak pernah dari input pengguna → aman dari path traversal.
const KEY_PATTERN = /^[a-z-]+\/[0-9a-f-]{36}$/;

const fileOf = (key: string) => {
  if (!KEY_PATTERN.test(key)) throw new Error("Storage key tidak valid");
  return path.join(ROOT, `${key}.bin`);
};

export async function putPrivateFile(prefix: "ktp" | "signature" | "stamp" | "template" | "logo" | "attachment" | "letter" | "complaint" | "announcement" | "finance", content: Buffer): Promise<string> {
  const key = `${prefix}/${randomUUID()}`;
  const file = fileOf(key);
  // mode 0700/0600: hanya pemilik proses yang bisa membaca ciphertext (pengguna lokal lain tidak).
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  await writeFile(file, encryptBuffer(content), { flag: "wx", mode: 0o600 });
  return key;
}

export async function getPrivateFile(key: string): Promise<Buffer> {
  return decryptBuffer(await readFile(fileOf(key)));
}

export async function deletePrivateFile(key: string): Promise<void> {
  await rm(fileOf(key), { force: true });
}
