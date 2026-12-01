import { importPKCS8, SignJWT } from "jose";
import { env } from "./env";

// Pengirim push notification lewat Firebase Cloud Messaging (HTTP v1).
// Kredensial service account dari .env (FCM_*). Tanpa kredensial, push dilewati tanpa error.

/** `urgent` = peringatan darurat: kanal Android "darurat" & suara, prioritas tinggi di iOS. */
export type PushMessage = { title: string; body: string; data: Record<string, string>; urgent?: boolean };
export type PushResult = { token: string; ok: boolean; invalidToken: boolean };

const OAUTH_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";

let cachedToken: { value: string; expiresAt: number } | null = null;
let warned = false;

function credentials() {
  const { FCM_PROJECT_ID, FCM_CLIENT_EMAIL, FCM_PRIVATE_KEY } = env();
  if (!FCM_PROJECT_ID || !FCM_CLIENT_EMAIL || !FCM_PRIVATE_KEY) return null;
  // Kunci di .env biasanya ditulis dengan "\n" literal.
  return { projectId: FCM_PROJECT_ID, clientEmail: FCM_CLIENT_EMAIL, privateKey: FCM_PRIVATE_KEY.replace(/\\n/g, "\n") };
}

export const pushEnabled = () => credentials() !== null;

/** Token akses Google (OAuth 2.0, JWT bearer) — disimpan sampai 5 menit sebelum kedaluwarsa. */
async function accessToken(c: NonNullable<ReturnType<typeof credentials>>) {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 5 * 60_000) return cachedToken.value;
  const key = await importPKCS8(c.privateKey, "RS256");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(c.clientEmail)
    .setAudience(OAUTH_URL)
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(key);
  const res = await fetch(OAUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    cachedToken = null;
    throw new Error(`Gagal mendapat token FCM (${res.status})`);
  }
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

async function sendOne(c: NonNullable<ReturnType<typeof credentials>>, bearer: string, token: string, msg: PushMessage): Promise<PushResult> {
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${c.projectId}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      message: {
        token,
        notification: { title: msg.title, body: msg.body },
        data: msg.data,
        android: { priority: "high", ...(msg.urgent && { notification: { channel_id: "darurat", sound: "default" } }) },
        ...(msg.urgent && { apns: { headers: { "apns-priority": "10" }, payload: { aps: { sound: "default" } } } }),
      },
    }),
  });
  if (res.status === 401) cachedToken = null;
  if (res.ok) return { token, ok: true, invalidToken: false };
  // Token tidak terdaftar lagi (aplikasi dihapus / token kedaluwarsa) → hapus dari database.
  const text = await res.text();
  const invalidToken = res.status === 404 || text.includes("UNREGISTERED") || (res.status === 400 && text.includes("registration token"));
  if (!invalidToken) console.error(`Push FCM gagal (${res.status}): ${text.slice(0, 200)}`);
  return { token, ok: false, invalidToken };
}

/** Kirim ke banyak token (maks. 10 bersamaan). Tidak pernah melempar error. */
export async function sendPush(tokens: string[], msg: PushMessage): Promise<PushResult[]> {
  const c = credentials();
  if (!c || tokens.length === 0) {
    if (!c && tokens.length && !warned) {
      warned = true;
      console.info("Push notification dilewati: FCM_* belum diisi di .env.");
    }
    return [];
  }
  try {
    const bearer = await accessToken(c);
    const results: PushResult[] = [];
    for (let i = 0; i < tokens.length; i += 10) {
      results.push(...(await Promise.all(tokens.slice(i, i + 10).map((t) => sendOne(c, bearer, t, msg)))));
    }
    return results;
  } catch (e) {
    console.error("Push FCM gagal:", e);
    return [];
  }
}
