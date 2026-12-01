import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  // Paket native (argon2) & pengolah dokumen dijalankan langsung dari node_modules, tidak di-bundle oleh Next.
  serverExternalPackages: ["argon2", "@prisma/client", "docxtemplater", "pizzip", "html-to-docx", "sanitize-html", "qrcode", "exceljs"],
  poweredByHeader: false,
};

export default nextConfig;
