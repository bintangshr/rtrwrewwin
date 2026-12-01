import { describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { trimPngToInk } from "./png-trim";

function makePng(width: number, height: number, ink: { x: number; y: number; w: number; h: number }) {
  const img = new PNG({ width, height });
  img.data.fill(0);
  for (let y = ink.y; y < ink.y + ink.h; y++) {
    for (let x = ink.x; x < ink.x + ink.w; x++) {
      const i = (width * y + x) * 4;
      img.data[i] = 0;
      img.data[i + 1] = 0;
      img.data[i + 2] = 0;
      img.data[i + 3] = 255;
    }
  }
  return Buffer.from(PNG.sync.write(img));
}

describe("trimPngToInk", () => {
  it("memotong ruang transparan di sekitar tinta", () => {
    const raw = makePng(200, 100, { x: 40, y: 60, w: 50, h: 20 });
    const trimmed = trimPngToInk(raw, { padding: 0 });
    const out = PNG.sync.read(trimmed);
    expect(out.width).toBe(50);
    expect(out.height).toBe(20);
  });

  it("menambah padding di sekitar tinta", () => {
    const raw = makePng(200, 100, { x: 40, y: 60, w: 50, h: 20 });
    const trimmed = trimPngToInk(raw, { padding: 4 });
    const out = PNG.sync.read(trimmed);
    expect(out.width).toBe(58);
    expect(out.height).toBe(28);
  });

  it("mengembalikan buffer asli bila seluruhnya transparan", () => {
    const empty = makePng(40, 20, { x: 0, y: 0, w: 0, h: 0 });
    expect(trimPngToInk(empty)).toBe(empty);
  });
});
