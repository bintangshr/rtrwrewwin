import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import type { LetterSettings } from "@/lib/types";
import { usePrivateImage } from "@/lib/usePrivateImage";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

// Ukuran & posisi TTD (RT & RW) dan cap RW di dokumen surat, dengan pratinjau berskala cm sungguhan
// (CSS `cm`: di layar mendekati ukuran cetak saat zoom browser 100%). Seperti di dokumen, gambar melayang
// berpusat di posisi penanda lalu digeser sesuai pengaturan: boleh menimpa teks, tidak menggeser isi surat.
// Di pratinjau, TTD & cap bisa langsung diseret (mouse / sentuh).

/** Tinggi ruang kosong untuk TTD di template contoh (3 baris 12 pt). */
const SLOT_CM = 1.5;

type SignatureStatus = { hasSignature: boolean; signature: { id: string } | null };
type Placement = Pick<LetterSettings, "signatureHeightCm" | "stampSizeCm" | "signatureOffsetXCm" | "signatureOffsetYCm" | "stampOffsetXCm" | "stampOffsetYCm">;
const KEYS = ["signatureHeightCm", "stampSizeCm", "signatureOffsetXCm", "signatureOffsetYCm", "stampOffsetXCm", "stampOffsetYCm"] as const;

const round1 = (v: number) => Math.round(v * 10) / 10;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const pick = (s: LetterSettings): Placement => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as Placement;

export function SignatureSizeSettings({ settings, stampUrl }: { settings: LetterSettings; stampUrl: string | null }) {
  const me = useMe();
  const toast = useToast();
  const qc = useQueryClient();
  const limits = settings.sizeLimits;
  const [v, setV] = useState<Placement>(() => pick(settings));
  useEffect(() => setV(pick(settings)), [settings]);
  const set = (patch: Partial<Placement>) => setV((cur) => ({ ...cur, ...patch }));

  const status = useQuery({ queryKey: ["me", "signature"], queryFn: () => api<SignatureStatus>("/me/signature") });
  const sig = status.data?.signature;
  const signature = usePrivateImage(sig ? "/me/signature/image" : null, sig?.id);

  const dirty = KEYS.some((k) => v[k] !== settings[k]);
  const save = useMutation({
    mutationFn: () => api<LetterSettings>("/settings/signature/size", { method: "PUT", body: v }),
    onSuccess: (d) => {
      qc.setQueryData(["settings", "signature"], d);
      toast.success("Ukuran & posisi tanda tangan dan cap disimpan.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Gagal menyimpan."),
  });

  // Seret di pratinjau: piksel → cm memakai lebar elemen 1 cm sungguhan.
  const cmRef = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ kind: "sig" | "stamp"; x: number; y: number; ox: number; oy: number } | null>(null);
  const { min: offMin, max: offMax } = limits.offsetCm;
  const startDrag = (kind: "sig" | "stamp") => (e: ReactPointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = {
      kind,
      x: e.clientX,
      y: e.clientY,
      ox: kind === "sig" ? v.signatureOffsetXCm : v.stampOffsetXCm,
      oy: kind === "sig" ? v.signatureOffsetYCm : v.stampOffsetYCm,
    };
  };
  const onDrag = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const pxPerCm = cmRef.current?.getBoundingClientRect().width || 37.8;
    const x = round1(clamp(d.ox + (e.clientX - d.x) / pxPerCm, offMin, offMax));
    const y = round1(clamp(d.oy + (e.clientY - d.y) / pxPerCm, offMin, offMax));
    set(d.kind === "sig" ? { signatureOffsetXCm: x, signatureOffsetYCm: y } : { stampOffsetXCm: x, stampOffsetYCm: y });
  };
  const endDrag = () => {
    drag.current = null;
  };

  const maxWidth = v.signatureHeightCm * limits.signatureWidthRatio;
  const place = (x: number, y: number) => ({ left: `calc(50% + ${x}cm)`, top: `calc(50% + ${y}cm)` });
  const handle = "absolute -translate-x-1/2 -translate-y-1/2 cursor-move touch-none select-none hover:outline hover:outline-1 hover:outline-dashed hover:outline-accent";
  const sigBox = (label: string) => (
    <span
      role="slider"
      aria-label={`Geser ${label}`}
      aria-valuetext={`${v.signatureOffsetXCm} cm, ${v.signatureOffsetYCm} cm`}
      onPointerDown={startDrag("sig")}
      onPointerMove={onDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={place(v.signatureOffsetXCm, v.signatureOffsetYCm)}
      className={handle}
    >
      {signature.url ? (
        <img src={signature.url} alt={label} draggable={false} style={{ height: `${v.signatureHeightCm}cm`, maxWidth: `${maxWidth}cm` }} className="block object-contain" />
      ) : (
        <span
          style={{ height: `${v.signatureHeightCm}cm`, width: `${Math.min(maxWidth, v.signatureHeightCm * 2.2)}cm` }}
          className="grid place-items-center border border-dashed border-neutral-400 text-[10px] text-neutral-500"
        >
          {label}
        </span>
      )}
    </span>
  );
  const stampBox = (
    <span
      role="slider"
      aria-label="Geser cap RW"
      aria-valuetext={`${v.stampOffsetXCm} cm, ${v.stampOffsetYCm} cm`}
      onPointerDown={startDrag("stamp")}
      onPointerMove={onDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{ ...place(v.stampOffsetXCm, v.stampOffsetYCm), height: `${v.stampSizeCm}cm`, width: `${v.stampSizeCm}cm` }}
      className={`${handle} z-10`}
    >
      {stampUrl ? (
        <img src={stampUrl} alt="Cap RW" draggable={false} className="size-full object-contain opacity-90" />
      ) : (
        <span className="grid size-full place-items-center rounded-full border border-dashed border-neutral-400 text-[10px] text-neutral-500">Cap</span>
      )}
    </span>
  );

  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs text-ink/70">Ukuran & posisi tanda tangan dan cap di surat</span>
      <div className="grid gap-4 sm:grid-cols-2">
        <Slider
          label="Tinggi tanda tangan (RT & RW)"
          value={v.signatureHeightCm}
          min={limits.signatureHeightCm.min}
          max={limits.signatureHeightCm.max}
          onChange={(x) => set({ signatureHeightCm: x })}
          hint={`Lebar maksimal ${maxWidth.toFixed(1)} cm`}
        />
        <Slider label="Ukuran cap RW" value={v.stampSizeCm} min={limits.stampSizeCm.min} max={limits.stampSizeCm.max} onChange={(x) => set({ stampSizeCm: x })} />
      </div>

      {/* Pratinjau: potongan kaki surat di atas kertas putih, ukuran nyata dalam cm. */}
      <div className="overflow-x-auto border border-line bg-neutral-200 p-3">
        <div
          className="mx-auto bg-white text-black shadow-sm"
          style={{ width: "17cm", padding: "0.8cm 1.2cm", fontFamily: "'Times New Roman', Times, serif", fontSize: "12pt", lineHeight: 1.4 }}
        >
          <p className="m-0">Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.</p>
          <div className="mt-[0.6cm] grid grid-cols-2 text-center">
            <div className="flex flex-col items-center">
              <span>Ketua RT 01</span>
              <div className="relative w-full" style={{ height: `${SLOT_CM}cm` }}>
                {sigBox("TTD RT")}
              </div>
              <span className="underline">Nama Ketua RT</span>
            </div>
            <div className="flex flex-col items-center">
              <span>Ketua {me.rw?.name ?? "RW"}</span>
              <div className="relative w-full" style={{ height: `${SLOT_CM}cm` }}>
                {sigBox("TTD RW")}
                {stampBox}
              </div>
              <span className="underline">Nama Ketua RW</span>
            </div>
          </div>
          <div className="mt-[0.5cm] flex items-center gap-2 text-[9pt] text-neutral-500">
            <span ref={cmRef} className="inline-block h-[0.2cm] border-x border-b border-neutral-500" style={{ width: "1cm" }} />
            <span>= 1 cm</span>
          </div>
        </div>
      </div>

      <div className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
        <Offset label="Posisi tanda tangan" x={v.signatureOffsetXCm} y={v.signatureOffsetYCm} onReset={() => set({ signatureOffsetXCm: 0, signatureOffsetYCm: 0 })} />
        <Offset label="Posisi cap" x={v.stampOffsetXCm} y={v.stampOffsetYCm} onReset={() => set({ stampOffsetXCm: 0, stampOffsetYCm: 0 })} />
      </div>
      <p className="m-0 text-[12.5px] text-muted">
        Seret tanda tangan atau cap di pratinjau untuk menggesernya (maks. {offMax} cm dari titik penanda di template). Posisi tanda tangan berlaku
        untuk RT & RW. Tanda tangan & cap boleh menimpa teks: tidak menggeser nama atau isi surat. Pratinjau memakai tanda tangan Anda & cap RW; di
        layar mendekati ukuran cetak saat zoom browser 100%. Berlaku untuk dokumen yang dibuat setelah disimpan: surat yang sudah jadi bisa dibuat
        ulang dokumennya.
      </p>
      <div className="flex gap-2">
        <Button loading={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
          Simpan ukuran & posisi
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            set({
              signatureHeightCm: limits.signatureHeightCm.default,
              stampSizeCm: limits.stampSizeCm.default,
              signatureOffsetXCm: 0,
              signatureOffsetYCm: 0,
              stampOffsetXCm: 0,
              stampOffsetYCm: 0,
            })
          }
        >
          Kembalikan bawaan
        </Button>
      </div>
    </div>
  );
}

function Offset({ label, x, y, onReset }: { label: string; x: number; y: number; onReset: () => void }): ReactNode {
  const fmt = (n: number, pos: string, neg: string) => (n === 0 ? "0" : `${Math.abs(n).toFixed(1)} cm ${n > 0 ? pos : neg}`);
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-ink/70">{label}:</span>
      <span className="font-mono">
        {fmt(x, "kanan", "kiri")}, {fmt(y, "bawah", "atas")}
      </span>
      {(x !== 0 || y !== 0) && (
        <button type="button" onClick={onReset} className="text-[12px] font-bold text-primary hover:underline">
          Ke tengah
        </button>
      )}
    </span>
  );
}

function Slider({ label, value, min, max, onChange, hint }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between text-[13px]">
        <span>{label}</span>
        <span className="font-mono font-bold">{value.toFixed(1)} cm</span>
      </span>
      <input type="range" min={min} max={max} step={0.1} value={value} onChange={(e) => onChange(round1(Number(e.target.value)))} className="accent-[var(--ink)]" />
      <span className="flex justify-between text-[11px] text-muted">
        <span>{min} cm</span>
        {hint && <span>{hint}</span>}
        <span>{max} cm</span>
      </span>
    </label>
  );
}
