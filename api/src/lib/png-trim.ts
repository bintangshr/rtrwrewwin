import { PNG } from "pngjs";

export type TrimPngOptions = {
  /** Pixel padding di sekitar tinta (default 4). */
  padding?: number;
  /** Alpha di atas nilai ini dihitung sebagai tinta (default 16). */
  alphaThreshold?: number;
};

/**
 * Potong PNG ke bounding box tinta (non-transparan).
 * Mengatasi TTD dari kanvas penuh yang menempatkan goresan di bawah/tengah pad —
 * tanpa trim, penempatan di surat mengikuti kotak file, bukan tinta.
 */
export function trimPngToInk(png: Buffer, opts: TrimPngOptions = {}): Buffer {
  const padding = opts.padding ?? 4;
  const thr = opts.alphaThreshold ?? 16;

  let img: PNG;
  try {
    img = PNG.sync.read(png);
  } catch {
    return png;
  }

  const { width, height, data } = img;
  if (width < 1 || height < 1) return png;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(width * y + x) * 4 + 3];
      if (a > thr) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Kosong / gagal deteksi — biarkan apa adanya.
  if (maxX < 0) return png;

  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(width - 1, maxX + padding);
  maxY = Math.min(height - 1, maxY + padding);

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  if (tw === width && th === height) return png;

  const out = new PNG({ width: tw, height: th });
  for (let y = 0; y < th; y++) {
    const src = ((minY + y) * width + minX) * 4;
    const dst = y * tw * 4;
    data.copy(out.data, dst, src, src + tw * 4);
  }
  return Buffer.from(PNG.sync.write(out));
}
