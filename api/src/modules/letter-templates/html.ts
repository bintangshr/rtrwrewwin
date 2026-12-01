import sanitizeHtml from "sanitize-html";
import HTMLtoDOCX from "html-to-docx";

// Template yang dibuat di editor web disimpan sebagai HTML, lalu diubah ke .docx saat diunduh/diisi.

export const MAX_TEMPLATE_HTML = 200_000;

/**
 * Hanya tag format teks yang diizinkan (tebal, miring, garis bawah, perataan, daftar, tabel).
 * Script, atribut event, tautan, dan gambar dibuang — mencegah XSS saat HTML ditampilkan di dashboard.
 * Catatan: <img> sengaja tidak diizinkan, sehingga pembaca ukuran gambar di html-to-docx tidak pernah dipakai.
 */
export function sanitizeTemplateHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "ol", "ul", "li", "table", "thead", "tbody", "tr", "th", "td", "h1", "h2", "h3", "blockquote", "span", "div"],
    allowedAttributes: { "*": ["style"], td: ["colspan", "rowspan", "style"], th: ["colspan", "rowspan", "style"] },
    allowedStyles: { "*": { "text-align": [/^(left|right|center|justify)$/] } },
    disallowedTagsMode: "discard",
  });
}

/** Penanda [..] di teks HTML (setelah dibersihkan). Editor menyisipkan penanda sebagai satu kesatuan teks. */
export function extractHtmlVariables(html: string): string[] {
  const text = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} });
  return [...text.matchAll(/\[([^[\]\n]{1,60})\]/g)].map((m) => m[1].trim());
}

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Ganti penanda dengan nilai (di-escape agar data tidak bisa menyisipkan HTML). */
export function fillHtml(html: string, data: Record<string, string>): string {
  return html.replace(/\[([a-z][a-z0-9_]{1,39})\]/g, (whole, key: string) =>
    key in data ? escapeHtml(data[key]).replace(/\n/g, "<br>") : whole,
  );
}

export type Letterhead = { title: string; lines: string[] };

/** Kop surat RW untuk template editor. */
export function letterheadHtml(kop: Letterhead): string {
  const lines = kop.lines.filter(Boolean).map((l) => `<p style="text-align: center">${escapeHtml(l)}</p>`).join("");
  return `<p style="text-align: center"><strong>${escapeHtml(kop.title)}</strong></p>${lines}<hr>`;
}

/** HTML → .docx A4 dengan kop di bagian atas halaman. */
/**
 * Margin halaman (twip). header/footer/gutter wajib diisi: bila kosong, html-to-docx menulis "undefined"
 * ke XML dan berkas tidak bisa dibuka Microsoft Word. (gutter tidak ada di tipe library, tetapi dipakai.)
 */
const PAGE_MARGINS = { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720, gutter: 0 };

export async function htmlToDocx(bodyHtml: string, kop: Letterhead, title: string): Promise<Buffer> {
  const out = await HTMLtoDOCX(`<!DOCTYPE html><html><body>${bodyHtml}</body></html>`, letterheadHtml(kop), {
    orientation: "portrait",
    title,
    creator: kop.title,
    font: "Times New Roman",
    fontSize: 24, // setengah poin → 12 pt
    header: true,
    margins: PAGE_MARGINS,
  });
  if (Buffer.isBuffer(out)) return out;
  if (out instanceof ArrayBuffer) return Buffer.from(out);
  return Buffer.from(await (out as Blob).arrayBuffer());
}
