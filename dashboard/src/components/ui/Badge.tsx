import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Label status pill: hot (urgent), warm (proses), done (sukses), out (netral/tolak). */
export type Tone = "hot" | "warm" | "done" | "out";

const TONES: Record<Tone, string> = {
  // Outline rose — jangan pernah isi merah padat (secondary-container).
  hot: "border border-secondary/40 bg-secondary-fixed/80 text-on-secondary-fixed",
  warm: "bg-amber-50 text-amber-800",
  done: "bg-tertiary-fixed/40 text-tertiary-container",
  out: "bg-surface-container text-on-surface-variant",
};

const STATUS_TONE: Record<string, Tone> = {
  Baru: "warm",
  Belum: "warm",
  Menunggak: "warm",
  Diproses: "warm",
  Ditangani: "warm",
  Menunggu: "warm",
  "Menunggu approval": "warm",
  "Revisi warga": "warm",
  "Belum lengkap": "warm",
  Selesai: "done",
  Ditandatangani: "done",
  Disetujui: "done",
  Lunas: "done",
  Lengkap: "done",
  Aktif: "done",
  Ditolak: "out",
  Nonaktif: "out",
  Pindah: "out",
};

export function Badge({ tone, children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  const t = tone ?? (typeof children === "string" ? STATUS_TONE[children] : undefined) ?? "done";
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-3 py-0.5 font-[family-name:var(--font-label)] text-[11px] font-semibold tracking-[0.02em]",
        TONES[t],
        className,
      )}
    >
      {children}
    </span>
  );
}
