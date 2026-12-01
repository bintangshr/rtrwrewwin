import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { env } from "./env";

// Enkripsi data pribadi (NIK, No. KK, URL RTSP) — AES-256-GCM.
// Format tersimpan: v1.<iv>.<tag>.<ciphertext> (base64url)

const key = () => Buffer.from(env().DATA_ENCRYPTION_KEY, "base64");

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), data.toString("base64url")].join(".");
}

export function decrypt(stored: string): string {
  const [version, iv, tag, data] = stored.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Format data terenkripsi tidak dikenal");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

// File biner (foto KTP, lampiran): [12 byte IV][16 byte tag][ciphertext]
const FILE_IV = 12;
const FILE_TAG = 16;

export function encryptBuffer(plain: Buffer): Buffer {
  const iv = randomBytes(FILE_IV);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}

export function decryptBuffer(stored: Buffer): Buffer {
  if (stored.length < FILE_IV + FILE_TAG) throw new Error("File terenkripsi rusak");
  const decipher = createDecipheriv("aes-256-gcm", key(), stored.subarray(0, FILE_IV));
  decipher.setAuthTag(stored.subarray(FILE_IV, FILE_IV + FILE_TAG));
  return Buffer.concat([decipher.update(stored.subarray(FILE_IV + FILE_TAG)), decipher.final()]);
}

/** HMAC-SHA256 NIK untuk pencarian/cek duplikat tanpa mendekripsi. */
export function nikHash(nik: string): string {
  return createHmac("sha256", Buffer.from(env().NIK_HMAC_KEY, "base64")).update(nik).digest("hex");
}

/** NIK/No. KK tersamar: 4 digit awal dan 4 digit akhir. */
export function maskId(value: string): string {
  if (value.length <= 8) return value;
  return `${value.slice(0, 4)}${"•".repeat(value.length - 8)}${value.slice(-4)}`;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}
