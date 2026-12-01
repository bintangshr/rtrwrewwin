// Mencetak nilai acak untuk JWT_ACCESS_SECRET, DATA_ENCRYPTION_KEY, dan NIK_HMAC_KEY.
import { randomBytes } from "node:crypto";

const key = () => randomBytes(32).toString("base64");

console.log(`JWT_ACCESS_SECRET="${key()}"`);
console.log(`DATA_ENCRYPTION_KEY="${key()}"`);
console.log(`NIK_HMAC_KEY="${key()}"`);
