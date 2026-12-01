import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import InspectModule from "docxtemplater/js/inspect-module.js";
import { ApiError } from "@/lib/errors";

// Membaca, memeriksa, dan mengisi file .docx template. Penanda ditulis [nama_variabel].

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const MAX_DOCX_BYTES = 5 * 1024 * 1024;

const MAX_ENTRIES = 1000;
const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024; // cegah "zip bomb"

const DELIMITERS = { start: "[", end: "]" };

const invalid = (message: string, details?: unknown) => new ApiError(422, "INVALID_TEMPLATE", message, details);

/** Pastikan file benar-benar dokumen Word (.docx) biasa: bukan zip lain, bukan ber-macro, tidak membengkak. */
export function loadDocx(buffer: Buffer): PizZip {
  if (buffer.length > MAX_DOCX_BYTES) throw new ApiError(422, "FILE_TOO_LARGE", "Ukuran file .docx maksimal 5 MB.");
  if (buffer.length < 4 || buffer.readUInt32LE(0) !== 0x04034b50) throw invalid("File harus berupa dokumen Word (.docx).");

  let zip: PizZip;
  try {
    zip = new PizZip(buffer);
  } catch {
    throw invalid("File .docx rusak atau tidak bisa dibaca.");
  }

  const entries = Object.values(zip.files);
  const uncompressed = entries.reduce((sum, f) => sum + ((f as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0), 0);
  if (entries.length > MAX_ENTRIES || uncompressed > MAX_UNCOMPRESSED_BYTES) throw invalid("Isi file .docx terlalu besar.");

  const contentTypes = zip.file("[Content_Types].xml")?.asText() ?? "";
  if (!zip.file("word/document.xml") || !contentTypes.includes("wordprocessingml.document.main+xml")) {
    throw invalid("File harus berupa dokumen Word (.docx).");
  }
  if (zip.file("word/vbaProject.bin") || /macroEnabled/i.test(contentTypes)) {
    throw invalid("Dokumen berisi macro tidak diizinkan. Simpan ulang sebagai .docx biasa.");
  }
  return zip;
}

function compile(zip: PizZip, modules: InspectModule[] = []) {
  try {
    return new Docxtemplater(zip, {
      modules,
      delimiters: DELIMITERS,
      paragraphLoop: true,
      linebreaks: true,
      errorLogging: false,
      // Nilai kosong ditulis kosong, bukan "undefined".
      nullGetter: () => "",
    });
  } catch (err) {
    throw templateSyntaxError(err);
  }
}

/** Daftar penanda di dokumen. Perulangan/kondisi ([#..], [/..], [^..], [@..]) tidak didukung. */
export function inspectDocx(buffer: Buffer): string[] {
  const inspect = new InspectModule();
  compile(loadDocx(buffer), [inspect]);
  const special = inspect.getAllStructuredTags().filter((t) => t.module);
  if (special.length) {
    throw invalid("Template hanya boleh berisi penanda sederhana seperti [nama]; perulangan/kondisi tidak didukung.", {
      tags: special.map((t) => String(t.value)),
    });
  }
  return Object.keys(inspect.getAllTags());
}

/** Isi template dengan data; menghasilkan .docx baru. */
export function renderDocx(buffer: Buffer, data: Record<string, string>): Buffer {
  const doc = compile(loadDocx(buffer));
  try {
    doc.render(data);
  } catch (err) {
    throw templateSyntaxError(err);
  }
  return doc.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" });
}

type TemplateErrorItem = { properties?: { id?: string; context?: string; xtag?: string } };

/** Terjemahkan error sintaks docxtemplater menjadi pesan yang menunjukkan letak kesalahan. */
function templateSyntaxError(err: unknown): unknown {
  const props = (err as { properties?: { errors?: TemplateErrorItem[]; id?: string; context?: string } })?.properties;
  if (!props) return err;
  const items: TemplateErrorItem[] = props.errors?.length ? props.errors : [{ properties: props }];
  const problems = items.slice(0, 10).map((e) => {
    const context = (e.properties?.context ?? "").trim().slice(0, 40);
    switch (e.properties?.id) {
      case "unclosed_tag":
        return `Penanda belum ditutup "]" di sekitar: "${context}"`;
      case "unopened_tag":
        return `Ada "]" tanpa pasangan "[" di sekitar: "${context}"`;
      case "duplicate_open_tag":
      case "duplicate_close_tag":
        return `Kurung siku ganda di sekitar: "${context}"`;
      default:
        return `Penanda tidak valid di sekitar: "${context}"`;
    }
  });
  return invalid(`Template tidak valid: ${problems[0]}${problems.length > 1 ? ` (+${problems.length - 1} lainnya)` : ""}.`, {
    problems,
  });
}
