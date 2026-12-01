import { useRef, type ReactNode } from "react";

// Bagian bersama dialog geser TTD (surat PDF & surat template).

/** Buang area transparan di sekeliling TTD (server juga memotongnya), agar ukuran di pratinjau sama dengan hasil. */
export async function trimToInk(url: string): Promise<{ url: string; aspect: number }> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d");
  if (!ctx || !c.width || !c.height) return { url, aspect: img.naturalWidth / Math.max(1, img.naturalHeight) };
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  let [x0, y0, x1, y1] = [c.width, c.height, -1, -1];
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (data[(y * c.width + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0) return { url, aspect: c.width / c.height };
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return { url: out.toDataURL("image/png"), aspect: out.width / out.height };
}

export function SizeSlider({ label, value, onChange, disabled }: { label: string; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label className="flex items-center gap-3">
      <span className="w-[76px] flex-none text-muted">{label}</span>
      <input
        type="range"
        min={0.5}
        max={2.2}
        step={0.05}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-w-0 flex-1"
      />
      <span className="w-10 text-right font-mono text-[12px] text-muted">{Math.round(value * 100)}%</span>
    </label>
  );
}

/**
 * Kotak yang bisa ditarik (mouse/sentuh) atau digeser dengan tombol panah saat fokus.
 * `onDelta` menerima pergeseran dalam piksel layar; pemanggil mengubahnya ke satuannya sendiri.
 */
export function Draggable({
  label,
  rect,
  onDelta,
  tone,
  children,
}: {
  label: string;
  rect: { left: number; top: number; width: number; height: number };
  onDelta: (dx: number, dy: number) => void;
  tone: "primary" | "secondary";
  children: ReactNode;
}) {
  const drag = useRef<{ ox: number; oy: number } | null>(null);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Geser ${label} (tombol panah)`}
      className="absolute z-10 cursor-grab touch-none select-none outline-none active:cursor-grabbing"
      style={rect}
      onKeyDown={(e) => {
        const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
        if (!d) return;
        e.preventDefault();
        onDelta(d[0]!, d[1]!);
      }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { ox: e.clientX, oy: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const dx = e.clientX - drag.current.ox;
        const dy = e.clientY - drag.current.oy;
        drag.current = { ox: e.clientX, oy: e.clientY };
        onDelta(dx, dy);
      }}
      onPointerUp={(e) => {
        drag.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      <div className={`h-full w-full border-2 border-dashed ${tone === "primary" ? "border-primary" : "border-secondary"}`}>{children}</div>
      <span
        className={`absolute -top-5 left-0 rounded px-1.5 text-[10px] font-bold ${tone === "primary" ? "bg-primary text-on-primary" : "bg-secondary text-on-secondary"}`}
      >
        {label}
      </span>
    </div>
  );
}
