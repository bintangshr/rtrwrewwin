import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Kunci dummy 32 byte (base64) khusus test; bukan rahasia.
const testKey = Buffer.alloc(32, 7).toString("base64");

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "test/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://localhost:5432/rw08_test",
      JWT_ACCESS_SECRET: testKey,
      DATA_ENCRYPTION_KEY: testKey,
      NIK_HMAC_KEY: testKey,
      CORS_ORIGINS: "http://localhost:5173",
      PUBLIC_VERIFY_URL: "http://localhost:4000/api/v1/verify",
    },
  },
});
