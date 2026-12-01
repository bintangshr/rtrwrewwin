import PizZip from "pizzip";

// Menyisipkan gambar (tanda tangan, cap, QR) ke .docx yang sudah diisi docxtemplater.
// Penanda gambar diisi dulu dengan teks unik (lihat imageMarker), lalu teks itu diganti elemen <w:drawing>.

const EMU_PER_CM = 360000;

/** Teks sementara di dokumen yang nanti diganti gambar. Hanya karakter aman XML. */
export const imageMarker = (key: string) => `@@IMG_${key}@@`;

export type DocImage = {
  key: string; // mis. "ttd_rt"
  png: Buffer;
  heightCm: number;
  maxWidthCm: number;
  /** Lapisan saat saling tindih (lebih besar = di atas), mis. cap di atas tanda tangan. */
  layer?: number;
  /** Geser dari titik penanda (cm): + ke kanan / ke bawah. */
  offsetXCm?: number;
  offsetYCm?: number;
  /**
   * baseline (default TTD): bawah gambar di baris penanda — duduk di atas nama.
   * center (cap): pusat gambar di tengah baris penanda.
   */
  anchor?: "baseline" | "center";
};

/** Perkiraan tinggi satu baris teks 12 pt (cm). */
const LINE_CM = 0.5;

export type AppendedImage = { png: Buffer; widthCm: number; caption: string };

function pngSize(png: Buffer) {
  // IHDR: lebar & tinggi di byte 16–23.
  if (png.length < 24 || png.readUInt32BE(12) !== 0x49484452) throw new Error("Gambar tanda tangan bukan PNG yang valid.");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

const escapeXml = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const WP = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing";

/** Elemen gambar inline (namespace dideklarasikan di elemen agar tidak bergantung pada root dokumen). */
function drawingXml(relId: string, id: number, name: string, cx: number, cy: number) {
  return (
    `<w:drawing><wp:inline xmlns:wp="${WP}" distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${escapeXml(name)}"/>` +
    graphicXml(relId, id, name, cx, cy) +
    `</wp:inline></w:drawing>`
  );
}

/**
 * Elemen gambar melayang (tanpa text wrap). Tidak memakan tempat di baris,
 * jadi ukuran tanda tangan / cap tidak menggeser teks lain — boleh saling tindih dengan teks & gambar lain.
 */
function floatingDrawingXml(
  relId: string,
  id: number,
  name: string,
  cx: number,
  cy: number,
  layer: number,
  offsetXCm = 0,
  offsetYCm = 0,
  anchor: "baseline" | "center" = "baseline",
) {
  const x = Math.round(offsetXCm * EMU_PER_CM - cx / 2);
  // relativeFrom=line: posOffset dari atas baris ke atas gambar.
  // baseline → bawah TTD menempel baris penanda; center → pusat di tengah baris (cap).
  const y =
    anchor === "center"
      ? Math.round((LINE_CM / 2 + offsetYCm) * EMU_PER_CM - cy / 2)
      : Math.round(offsetYCm * EMU_PER_CM - cy);
  return (
    `<w:drawing><wp:anchor xmlns:wp="${WP}" distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${251658240 + layer}" ` +
    `behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">` +
    `<wp:simplePos x="0" y="0"/>` +
    `<wp:positionH relativeFrom="character"><wp:posOffset>${x}</wp:posOffset></wp:positionH>` +
    `<wp:positionV relativeFrom="line"><wp:posOffset>${y}</wp:posOffset></wp:positionV>` +
    `<wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>` +
    `<wp:docPr id="${id}" name="${escapeXml(name)}"/>` +
    graphicXml(relId, id, name, cx, cy) +
    `</wp:anchor></w:drawing>`
  );
}

function graphicXml(relId: string, id: number, name: string, cx: number, cy: number) {
  return (
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="${id}" name="${escapeXml(name)}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    `</pic:pic></a:graphicData></a:graphic>`
  );
}

/** Ukuran gambar dipertahankan proporsinya, dibatasi tinggi & lebar maksimum. */
function fit(png: Buffer, heightCm: number, maxWidthCm: number) {
  const { width, height } = pngSize(png);
  let cy = heightCm * EMU_PER_CM;
  let cx = (cy * width) / height;
  if (cx > maxWidthCm * EMU_PER_CM) {
    cx = maxWidthCm * EMU_PER_CM;
    cy = (cx * height) / width;
  }
  return { cx: Math.round(cx), cy: Math.round(cy) };
}

/**
 * Tabel tanpa lebar (mis. hasil editor template) dibuat Word menyempit mengikuti isi, sedangkan pratinjau di browser
 * memakai lebar kolom. Beri lebar tetap = jumlah kolom (tblGrid) agar Word, pratinjau, dan posisi TTD sama.
 */
export function fixTableWidths(doc: string): string {
  return doc.replace(/<w:tbl>([\s\S]*?)<\/w:tblGrid>/g, (block) => {
    if (/<w:tblW[ />]/.test(block)) return block;
    const total = [...block.matchAll(/<w:gridCol w:w="(\d+)"/g)].reduce((sum, m) => sum + Number(m[1]), 0);
    if (!total) return block;
    return block.replace("<w:tblPr>", `<w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblLayout w:type="fixed"/>`);
  });
}

export function insertImages(docx: Buffer, images: DocImage[], appended: AppendedImage[] = []): Buffer {
  const zip = new PizZip(docx);
  let doc = fixTableWidths(zip.file("word/document.xml")!.asText());
  let rels = zip.file("word/_rels/document.xml.rels")?.asText() ?? `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
  let types = zip.file("[Content_Types].xml")!.asText();
  if (!/Extension="png"/i.test(types)) types = types.replace("</Types>", `<Default Extension="png" ContentType="image/png"/></Types>`);

  let n = 0;
  const addMedia = (png: Buffer, name: string) => {
    n += 1;
    const relId = `rIdLetterImg${n}`;
    const target = `media/letter_${n}_${name}.png`;
    zip.file(`word/${target}`, png);
    rels = rels.replace(
      "</Relationships>",
      `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${target}"/></Relationships>`,
    );
    return { relId, id: 90000 + n };
  };

  for (const img of images) {
    const marker = imageMarker(img.key);
    if (!doc.includes(marker)) continue;
    const { relId, id } = addMedia(img.png, img.key);
    const { cx, cy } = fit(img.png, img.heightCm, img.maxWidthCm);
    const drawing = floatingDrawingXml(
      relId,
      id,
      img.key,
      cx,
      cy,
      img.layer ?? 0,
      img.offsetXCm,
      img.offsetYCm,
      img.anchor ?? "baseline",
    );
    // Pecah run teks di posisi penanda: [teks sebelum] [gambar] [teks sesudah].
    const re = new RegExp(`(<w:t(?: [^>]*)?>)([^<]*?)${marker}([^<]*?)(</w:t>)`);
    while (re.test(doc)) {
      doc = doc.replace(re, (_m, open: string, before: string, after: string, close: string) =>
        `${open}${before}${close}</w:r><w:r>${drawing}</w:r><w:r><w:t xml:space="preserve">${after}${close}`,
      );
    }
    // Sisa penanda yang terpecah antar-run (jarang) dibuang agar tidak tercetak.
    doc = doc.split(marker).join("");
  }

  // Gambar tambahan di akhir dokumen (mis. QR verifikasi), sebelum pengaturan halaman terakhir.
  for (const img of appended) {
    const { relId, id } = addMedia(img.png, "qr");
    const size = Math.round(img.widthCm * EMU_PER_CM);
    const paragraph =
      `<w:p><w:r>${drawingXml(relId, id, "qr", size, size)}</w:r></w:p>` +
      `<w:p><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">${escapeXml(img.caption)}</w:t></w:r></w:p>`;
    const idx = doc.lastIndexOf("<w:sectPr");
    doc = idx >= 0 ? doc.slice(0, idx) + paragraph + doc.slice(idx) : doc.replace("</w:body>", `${paragraph}</w:body>`);
  }

  zip.file("word/document.xml", doc);
  zip.file("word/_rels/document.xml.rels", rels);
  zip.file("[Content_Types].xml", types);
  return zip.generate({ type: "nodebuffer", compression: "DEFLATE" });
}
