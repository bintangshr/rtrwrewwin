import argon2 from "argon2";

// argon2id.
export const hashPassword = (plain: string) => argon2.hash(plain, { type: argon2.argon2id });

export async function verifyPassword(hash: string, plain: string) {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Dipanggil saat akun tidak ditemukan agar waktu respons login sama dengan akun yang ada
 * (mencegah menebak username/HP terdaftar dari lamanya respons).
 */
export async function verifyAgainstDummy(plain: string) {
  dummyHash ??= hashPassword("dummy-password-for-timing");
  await verifyPassword(await dummyHash, plain);
  return false;
}
