import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Konversi .docx → PDF memakai LibreOffice (mode headless).
// Bila LibreOffice belum terpasang, fungsi mengembalikan null dan dokumen tetap tersedia sebagai .docx.

const CANDIDATES = [
  process.env.LIBREOFFICE_PATH,
  "C:\\Program Files\\LibreOffice\\program\\soffice.exe",
  "C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe",
  "/usr/bin/soffice",
  "/usr/lib/libreoffice/program/soffice",
  "/Applications/LibreOffice.app/Contents/MacOS/soffice",
].filter((p): p is string => Boolean(p));

export function findLibreOffice(): string | null {
  return CANDIDATES.find((p) => existsSync(p)) ?? null;
}

// LibreOffice tidak aman dijalankan paralel dengan profil yang sama → antrean satu per satu.
let queue: Promise<unknown> = Promise.resolve();

export function convertDocxToPdf(docx: Buffer): Promise<Buffer | null> {
  const soffice = findLibreOffice();
  if (!soffice) return Promise.resolve(null);
  const job = queue.then(() => runConversion(soffice, docx));
  queue = job.catch(() => undefined);
  return job;
}

async function runConversion(soffice: string, docx: Buffer): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "rw08-pdf-"));
  try {
    const input = path.join(dir, "surat.docx");
    await writeFile(input, docx);
    await new Promise<void>((resolve, reject) => {
      execFile(
        soffice,
        [
          `-env:UserInstallation=${pathToFileURL(path.join(dir, "profile")).href}`,
          "--headless",
          "--norestore",
          "--convert-to",
          "pdf",
          "--outdir",
          dir,
          input,
        ],
        { timeout: 60_000, windowsHide: true },
        (err) => (err ? reject(new Error(`Konversi PDF gagal: ${err.message}`)) : resolve()),
      );
    });
    return await readFile(path.join(dir, "surat.pdf"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
