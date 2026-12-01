import { PDFDocument, rgb, StandardFonts, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import type { LetterFlow } from "@prisma/client";
import { ApiError } from "@/lib/errors";
import { detectImageType } from "@/lib/image";
import { trimPngToInk } from "@/lib/png-trim";
import { getPrivateFile } from "@/lib/storage";
import { SIGNATURE_SIZE } from "@/modules/settings/letter-settings.service";
import { currentRw } from "@/modules/settings/rw-profile.service";
import { verifyUrl } from "./letter.render";

/** 1 cm ≈ 28.35 PDF points. */
const CM = 28.35;

/** Batas halaman agar stamp tidak menghabiskan CPU/mem (form Disdukcapil biasanya 1–4 hlm). */
export const MAX_SOURCE_PDF_PAGES = 20;

/** Posisi TTD relatif halaman (nx/ny 0–1 dari kiri/bawah; page 0-based). */
export type StampPlacement = {
  nx: number;
  ny: number;
  page?: number;
  scale?: number;
};

export type ExternalStampInput = {
  sourcePdf: Buffer;
  flow: LetterFlow;
  rtPng?: Buffer | null;
  rwPng?: Buffer | null;
  stampPng?: Buffer | null;
  rtName?: string | null;
  rwName?: string | null;
  /** Bila diisi, QR verifikasi digambar di pojok kanan bawah halaman terakhir. */
  verifyHash?: string | null;
  number?: string | null;
  signatureHeightCm?: number;
  stampSizeCm?: number;
  signatureOffsetXCm?: number;
  signatureOffsetYCm?: number;
  stampOffsetXCm?: number;
  stampOffsetYCm?: number;
  /** Posisi geser per-surat; menimpa slot default bila ada. */
  rtPlacement?: StampPlacement | null;
  rwPlacement?: StampPlacement | null;
  /** Posisi cap (pusat) di halaman TTD RW; null = di sebelah TTD RW (perilaku lama). */
  stampPlacement?: Omit<StampPlacement, "page"> | null;
};

/**
 * Validasi PDF sumber sebelum disimpan: magic bytes, bukan terenkripsi, jumlah halaman wajar.
 * Mengembalikan dokumen yang sudah di-load (siap dipakai ulang bila perlu).
 */
export async function assertValidSourcePdf(buf: Buffer): Promise<{ pageCount: number }> {
  if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new ApiError(422, "INVALID_ATTACHMENT", "Berkas harus berupa PDF.");
  }
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(buf, { ignoreEncryption: false });
  } catch {
    throw new ApiError(
      422,
      "INVALID_ATTACHMENT",
      "PDF tidak dapat dibaca. Pastikan berkas tidak rusak dan tidak dilindungi kata sandi.",
    );
  }
  if (pdf.isEncrypted) {
    throw new ApiError(422, "INVALID_ATTACHMENT", "PDF terenkripsi / dilindungi kata sandi tidak diizinkan. Unggah salinan tanpa sandi.");
  }
  const pageCount = pdf.getPageCount();
  if (pageCount < 1) {
    throw new ApiError(422, "INVALID_ATTACHMENT", "PDF tidak memiliki halaman.");
  }
  if (pageCount > MAX_SOURCE_PDF_PAGES) {
    throw new ApiError(
      422,
      "INVALID_ATTACHMENT",
      `PDF maksimal ${MAX_SOURCE_PDF_PAGES} halaman (berkas ini ${pageCount} halaman).`,
    );
  }
  return { pageCount };
}

/**
 * Tempel TTD (dan cap/QR bila ada) di halaman terakhir PDF sumber.
 * Offset mengikuti Setting → Tanda tangan (sama satuan cm dengan surat template).
 */
export async function stampExternalPdf(input: ExternalStampInput): Promise<Buffer> {
  await assertValidSourcePdf(input.sourcePdf);
  const pdf = await PDFDocument.load(input.sourcePdf, { ignoreEncryption: false });
  const pages = pdf.getPages();
  const last = pages.at(-1);
  if (!last) throw new Error("PDF tidak memiliki halaman.");

  const rw = await currentRw();
  const sigH = (input.signatureHeightCm ?? rw.signatureHeightCm ?? SIGNATURE_SIZE.signatureHeightCm.default) * CM;
  const sigW = sigH * SIGNATURE_SIZE.signatureWidthRatio;
  const stampSize = (input.stampSizeCm ?? rw.stampSizeCm ?? SIGNATURE_SIZE.stampSizeCm.default) * CM;
  const offX = (input.signatureOffsetXCm ?? rw.signatureOffsetXCm ?? 0) * CM;
  const offY = (input.signatureOffsetYCm ?? rw.signatureOffsetYCm ?? 0) * CM;
  const stampOffX = (input.stampOffsetXCm ?? rw.stampOffsetXCm ?? 0) * CM;
  const stampOffY = (input.stampOffsetYCm ?? rw.stampOffsetYCm ?? 0) * CM;
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const { width } = last.getSize();
  const margin = 36;
  const baseline = 72; // dari bawah halaman (fallback bila belum digeser)
  const labelSize = 8;

  const slots = signatureSlots(input.flow, width, margin, baseline, sigW);

  if (input.rtPng) {
    const target = resolveStampTarget(pages, slots.rt, input.rtPlacement, sigW, sigH, offX, offY);
    if (target) {
      const { page: p, x, y, boxW, boxH } = target;
      await drawPng(pdf, p, trimPngToInk(input.rtPng), x, y, boxW, boxH);
      if (input.rtName) {
        p.drawText(clip(input.rtName, 28), {
          x,
          y: Math.max(24, y - 12),
          size: labelSize,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
      }
    }
  }

  if (input.rwPng) {
    const target = resolveStampTarget(pages, slots.rw, input.rwPlacement, sigW, sigH, offX, offY);
    if (target) {
      const { page: p, x, y, boxW, boxH } = target;
      await drawPng(pdf, p, trimPngToInk(input.rwPng), x, y, boxW, boxH);
      if (input.stampPng) {
        const sp = input.stampPlacement;
        if (sp && Number.isFinite(sp.nx) && Number.isFinite(sp.ny)) {
          const size = stampSize * (sp.scale && sp.scale > 0 ? sp.scale : 1);
          const { width: pw, height: ph } = p.getSize();
          await drawPng(pdf, p, input.stampPng, sp.nx * pw - size / 2, sp.ny * ph - size / 2, size, size);
        } else {
          await drawPng(pdf, p, input.stampPng, x + boxW * 0.55 + stampOffX, y + boxH * 0.15 - stampOffY, stampSize, stampSize);
        }
      }
      if (input.rwName) {
        p.drawText(clip(input.rwName, 28), {
          x,
          y: Math.max(24, y - 12),
          size: labelSize,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
      }
    }
  }

  if (input.verifyHash && input.number) {
    const qrPng = await QRCode.toBuffer(verifyUrl(input.verifyHash), {
      type: "png",
      margin: 0,
      width: 160,
      errorCorrectionLevel: "M",
    });
    const qrSize = 56;
    const qrX = width - margin - qrSize;
    const qrY = 18;
    await drawPng(pdf, last, qrPng, qrX, qrY, qrSize, qrSize);
    last.drawText(`Verifikasi: ${input.number}`, {
      x: Math.max(margin, qrX - 90),
      y: 8,
      size: 7,
      font,
      color: rgb(0.25, 0.25, 0.25),
    });
  }

  return Buffer.from(await pdf.save({ useObjectStreams: false }));
}

function signatureSlots(
  flow: LetterFlow,
  pageWidth: number,
  margin: number,
  baseline: number,
  sigW: number,
): { rt?: { x: number; y: number }; rw?: { x: number; y: number } } {
  const gap = 24;
  if (flow === "RT_ONLY") {
    return { rt: { x: (pageWidth - sigW) / 2, y: baseline } };
  }
  if (flow === "RW_ONLY") {
    return { rw: { x: (pageWidth - sigW) / 2, y: baseline } };
  }
  // RT kiri, RW kanan — mirip blok "Mengetahui" form Disdukcapil.
  return {
    rt: { x: margin, y: baseline },
    rw: { x: pageWidth - margin - sigW - gap, y: baseline },
  };
}

function resolveStampTarget(
  pages: PDFPage[],
  fallback: { x: number; y: number } | undefined,
  placement: StampPlacement | null | undefined,
  sigW: number,
  sigH: number,
  offX: number,
  offY: number,
): { page: PDFPage; x: number; y: number; boxW: number; boxH: number } | null {
  const scale = placement?.scale && placement.scale > 0 ? placement.scale : 1;
  const boxW = sigW * scale;
  const boxH = sigH * scale;

  if (placement && Number.isFinite(placement.nx) && Number.isFinite(placement.ny)) {
    const idx =
      placement.page != null && placement.page >= 0 && placement.page < pages.length
        ? placement.page
        : pages.length - 1;
    const page = pages[idx]!;
    const { width, height } = page.getSize();
    // nx/ny = pusat TTD, asal kiri–bawah.
    const cx = placement.nx * width;
    const cy = placement.ny * height;
    return {
      page,
      x: cx - boxW / 2 + offX,
      y: cy - boxH / 2 - offY,
      boxW,
      boxH,
    };
  }

  if (!fallback) return null;
  const page = pages.at(-1)!;
  return {
    page,
    x: fallback.x + offX,
    y: fallback.y - offY,
    boxW,
    boxH,
  };
}

/** Gambar dalam kotak w×h, proporsi dijaga, di tengah kotak (sama dengan kotak geser di pratinjau). */
async function drawPng(
  pdf: PDFDocument,
  page: PDFPage,
  bytes: Buffer,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const type = detectImageType(bytes);
  const img = type === "image/jpeg" ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes);
  const iw = img.width || 1;
  const ih = img.height || 1;
  let drawH = h;
  let drawW = (iw / ih) * drawH;
  if (drawW > w) {
    drawW = w;
    drawH = (ih / iw) * drawW;
  }
  page.drawImage(img, { x: x + (w - drawW) / 2, y: y + (h - drawH) / 2, width: drawW, height: drawH });
}

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1)}…`);

/** Muat PNG TTD dari storage key signature. */
export async function loadSignaturePng(imageKey: string | null | undefined): Promise<Buffer | null> {
  if (!imageKey) return null;
  return getPrivateFile(imageKey);
}
