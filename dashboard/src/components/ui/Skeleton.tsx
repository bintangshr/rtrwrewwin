import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";

// Kerangka tampilan saat data dimuat. Bentuknya meniru konten asli agar layout tidak "melompat"
// ketika data datang. Animasi denyut dimatikan bila pengguna memilih kurangi gerakan (reduce motion).

/** Blok abu-abu dasar. */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden className={cn("block bg-primary/10 motion-safe:animate-pulse", className)} style={style} />;
}

/** Pembungkus: diumumkan pembaca layar sebagai "Memuat…". */
export function SkeletonRegion({ label = "Memuat…", className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Lebar bervariasi tetapi tetap (tidak acak) supaya tidak berubah setiap render. */
const WIDTHS = ["72%", "55%", "84%", "64%", "48%", "78%", "60%", "90%"];
const width = (row: number, col: number) => WIDTHS[(row * 3 + col) % WIDTHS.length];

/**
 * Daftar/tabel bergaris: baris kepala + `rows` baris. `columns` = grid-template-columns konten aslinya.
 * Kolom pertama berisi judul + subjudul seperti baris data.
 */
export function RowsSkeleton({
  rows = 6,
  columns = "minmax(0,1.4fr) minmax(0,1fr) minmax(0,0.8fr) 110px",
  minWidth,
  header = true,
  label,
}: {
  rows?: number;
  columns?: string;
  minWidth?: number;
  header?: boolean;
  label?: string;
}) {
  const count = columns.trim().split(/\s+(?![^(]*\))/).length;
  const grid: CSSProperties = { gridTemplateColumns: columns, minWidth };
  return (
    <SkeletonRegion label={label} className="flex flex-col overflow-x-hidden">
      {header && (
        <div className="grid gap-3 border-b border-outline-variant py-2.5" style={grid}>
          {Array.from({ length: count }, (_, c) => (
            <Skeleton key={c} className="h-2.5" style={{ width: c === 0 ? "40%" : "55%" }} />
          ))}
        </div>
      )}
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="grid items-center gap-3 border-b border-outline-variant/30 py-3.5" style={grid}>
          {Array.from({ length: count }, (_, c) =>
            c === 0 ? (
              <span key={c} className="flex flex-col gap-1.5">
                <Skeleton className="h-3.5" style={{ width: width(r, c) }} />
                <Skeleton className="h-2.5" style={{ width: "45%" }} />
              </span>
            ) : (
              <Skeleton key={c} className="h-3" style={{ width: width(r, c) }} />
            ),
          )}
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** Daftar sederhana (judul + subjudul per baris), mis. riwayat atau daftar di kolom samping. */
export function ListSkeleton({ rows = 5, aside = false, label }: { rows?: number; aside?: boolean; label?: string }) {
  return (
    <SkeletonRegion label={label} className="flex flex-col">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center justify-between gap-3 border-b border-outline-variant/30 py-3">
          <span className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5" style={{ width: width(r, 0) }} />
            <Skeleton className="h-2.5" style={{ width: width(r, 2) }} />
          </span>
          {aside && <Skeleton className="h-6 w-20 flex-none" />}
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** Deretan angka utama (meniru StatStrip). */
export function StatsSkeleton({ count = 4, label }: { count?: number; label?: string }) {
  return (
    <SkeletonRegion label={label}>
      <div className="grid border-y border-outline-variant" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={cn("flex flex-col gap-2.5 px-5 py-[18px]", i > 0 && "border-l border-line")}>
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-8 w-[70%]" />
            <Skeleton className="h-2.5 w-[55%]" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

/** Kartu-kartu (mis. antrean verifikasi, template). */
export function CardsSkeleton({
  count = 3,
  className = "grid-cols-1 md:grid-cols-3",
  cardClassName = "h-44",
  label,
}: {
  count?: number;
  className?: string;
  cardClassName?: string;
  label?: string;
}) {
  return (
    <SkeletonRegion label={label} className={cn("grid gap-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn("civic-card flex flex-col gap-3 p-4", cardClassName)}>
          <Skeleton className="h-4" style={{ width: width(i, 0) }} />
          <Skeleton className="h-3" style={{ width: width(i, 2) }} />
          <Skeleton className="mt-auto h-9 w-full" />
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** Formulir: label + kotak isian. */
export function FormSkeleton({ fields = 4, columns = 1, label }: { fields?: number; columns?: 1 | 2; label?: string }) {
  return (
    <SkeletonRegion label={label} className={cn("grid gap-4", columns === 2 && "sm:grid-cols-2")}>
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </SkeletonRegion>
  );
}

/** Tempat gambar privat sebelum termuat (ukuran mengikuti kotak induk). */
export function ImageSkeleton({ className, label = "Memuat gambar…" }: { className?: string; label?: string }) {
  return (
    <SkeletonRegion label={label} className={cn("size-full", className)}>
      <Skeleton className="size-full min-h-10" />
    </SkeletonRegion>
  );
}

/** Halaman detail: kolom utama (blok besar + bagian) dan panel samping. */
export function DetailSkeleton({ asideWidth = "340px", label }: { asideWidth?: string; label?: string }) {
  return (
    <SkeletonRegion label={label}>
      <div
        className="grid grid-cols-1 items-start gap-6 xl:[grid-template-columns:var(--cols)]"
        style={{ ["--cols" as string]: `minmax(0,1fr) ${asideWidth}` }}
      >
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-px w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="flex flex-col gap-3">
                <Skeleton className="h-5 w-36" />
                {[0, 1, 2].map((r) => (
                  <span key={r} className="flex flex-col gap-1.5 border-b border-outline-variant/30 pb-2.5">
                    <Skeleton className="h-2.5 w-20" />
                    <Skeleton className="h-3.5" style={{ width: width(r, i) }} />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="civic-aside p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** Halaman yang sedang dimuat (pindah menu): kepala halaman + daftar. */
export function PageSkeleton() {
  return (
    <SkeletonRegion label="Memuat halaman…">
      <div className="flex flex-col gap-2.5 px-4 md:px-8 pt-[22px]">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-9 w-72 max-w-full" />
      </div>
      {/* Isi bertingkat disembunyikan dari pembaca layar agar "Memuat…" diumumkan sekali. */}
      <div aria-hidden className="flex flex-col gap-6 px-4 md:px-8 pb-16 pt-[22px]">
        <Skeleton className="h-9 w-80 max-w-full" />
        <RowsSkeleton rows={7} />
      </div>
    </SkeletonRegion>
  );
}

/** Saat sesi dipulihkan: kerangka aplikasi (kolom menu + kepala + isi). */
export function AppShellSkeleton() {
  return (
    <SkeletonRegion label="Memuat dashboard…" className="flex min-h-screen bg-background">
      <div className="hidden w-72 flex-none flex-col gap-3 border-r border-outline-variant/30 bg-surface-container-lowest p-6 lg:flex">
        <div className="mb-2 flex items-center gap-3">
          <Skeleton className="size-10 rounded-full" />
          <span className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-2.5 w-36" />
          </span>
        </div>
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-xl" />
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-between gap-5 border-b border-outline-variant/30 px-4 md:px-8">
          <Skeleton className="h-11 w-full max-w-md rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-full" />
        </div>
        <div aria-hidden>
          <PageSkeleton />
        </div>
      </div>
    </SkeletonRegion>
  );
}

/** Panel ringkas di samping daftar: kode & status, judul, 2×2 isian, paragraf, gambar, tombol. */
export function PanelSkeleton({ label }: { label?: string }) {
  return (
    <SkeletonRegion label={label} className="flex flex-col gap-4">
      <div className="flex justify-between">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-5 w-16" />
      </div>
      <Skeleton className="h-7 w-4/5" />
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-2.5 w-14" />
            <Skeleton className="h-3.5" style={{ width: width(i, 1) }} />
          </span>
        ))}
      </div>
      <span className="flex flex-col gap-1.5">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-[92%]" />
        <Skeleton className="h-3 w-3/5" />
      </span>
      <Skeleton className="h-28 w-full" />
      <div className="flex gap-2">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-28" />
      </div>
    </SkeletonRegion>
  );
}
