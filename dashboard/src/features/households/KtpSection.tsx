import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download, Eye, IdCard, Lock, Upload } from "lucide-react";
import { api, ApiError, downloadFile } from "@/lib/api";
import type { HouseholdDetail } from "@/lib/types";
import { usePrivateImage } from "@/lib/usePrivateImage";
import { useToast } from "@/components/ui/Toast";
import { ImageSkeleton } from "@/components/ui/Skeleton";
import { NumberedSection } from "./shared";

const MAX_BYTES = 5 * 1024 * 1024;

/** Foto KTP kepala keluarga. Melihat foto tercatat di audit log. */
export function KtpSection({
  household: h,
  editable,
  canView,
  onSaved,
}: {
  household: HouseholdDetail;
  editable: boolean;
  canView: boolean;
  onSaved: (h: HouseholdDetail) => void;
}) {
  const toast = useToast();
  // Foto dimuat saat diminta saja: setiap tampilan KTP tercatat di audit log.
  const [reveal, setReveal] = useState(false);
  const image = usePrivateImage(canView && h.hasKtp && reveal ? `/households/${h.id}/ktp` : null, h.updatedAt);

  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return api<HouseholdDetail>(`/households/${h.id}/ktp`, { method: "PUT", form });
    },
    onSuccess: (d) => {
      onSaved(d);
      toast.success("Foto KTP disimpan.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Gagal mengunggah foto."),
  });

  const input = useRef<HTMLInputElement>(null);
  const [downloading, setDownloading] = useState(false);
  const download = async () => {
    setDownloading(true);
    try {
      await downloadFile(`/households/${h.id}/ktp?download=1`, `KTP ${h.headName}.jpg`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal mengunduh foto KTP.");
    } finally {
      setDownloading(false);
    }
  };

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) return toast.error("File harus berupa gambar JPG atau PNG.");
    if (file.size > MAX_BYTES) return toast.error("Ukuran gambar maksimal 5 MB.");
    upload.mutate(file);
  };

  const preview =
    h.hasKtp && canView && !reveal ? (
      <span className="flex flex-col items-center gap-2">
        <IdCard className="size-6" aria-hidden />
        <button
          type="button"
          onClick={() => setReveal(true)}
          className="inline-flex min-h-9 items-center gap-1.5 border border-outline-variant bg-paper px-3 text-[13px] font-bold hover:bg-surface-container-low"
        >
          <Eye className="size-4" aria-hidden /> Lihat foto KTP
        </button>
        <span className="text-[12.5px] text-muted">Membuka foto KTP tercatat di log aktivitas.</span>
      </span>
    ) : image.url ? (
      <img src={image.url} alt={`Foto KTP ${h.headName}`} className="max-h-[260px] max-w-full object-contain" />
    ) : h.hasKtp && canView && !image.error ? (
      <ImageSkeleton className="h-[200px] w-full max-w-[320px]" label="Memuat foto KTP…" />
    ) : h.hasKtp && !canView ? (
      <span className="flex flex-col items-center gap-1.5 text-muted">
        <Lock className="size-6" aria-hidden />
        <span className="text-sm">Foto KTP tersimpan · hanya Ketua RW, atau Ketua / Sekretaris RT yang dapat melihat.</span>
      </span>
    ) : (
      <span className="flex flex-col items-center gap-1.5">
        <IdCard className="size-6" aria-hidden />
        <span className="text-sm font-semibold">{editable ? "Klik untuk unggah foto KTP" : "Foto KTP belum diunggah"}</span>
        {editable && <span className="text-[12.5px] text-muted">JPG / PNG · maks. 5 MB · metadata lokasi dihapus otomatis</span>}
      </span>
    );

  const button =
    "inline-flex min-h-9 items-center gap-1.5 border border-outline-variant bg-paper px-3 text-[13px] font-bold hover:bg-surface-container-low disabled:opacity-60";
  const canDownload = h.hasKtp && canView;
  const canReplace = editable && h.hasKtp;

  return (
    <NumberedSection no="04" title="Foto KTP kepala keluarga" description="Foto jelas, tidak terpotong.">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {editable && !h.hasKtp ? (
        // Belum ada foto: seluruh kotak menjadi tombol unggah.
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={upload.isPending}
          className="grid min-h-[180px] w-full cursor-pointer place-items-center border border-dashed border-outline-variant/50 bg-surface p-4 text-center hover:bg-surface-container-low disabled:pointer-events-none disabled:opacity-60"
        >
          {preview}
        </button>
      ) : (
        <div className="grid min-h-[180px] place-items-center border border-dashed border-outline-variant/40 bg-surface p-4 text-center">
          {preview}
        </div>
      )}
      {(canDownload || canReplace) && (
        <div className="flex flex-wrap items-center gap-2">
          {canDownload && (
            <button type="button" onClick={download} disabled={downloading} className={button}>
              <Download className="size-4" aria-hidden /> {downloading ? "Mengunduh…" : "Unduh KTP"}
            </button>
          )}
          {canReplace && (
            <button type="button" onClick={() => input.current?.click()} disabled={upload.isPending} className={button}>
              <Upload className="size-4" aria-hidden /> {upload.isPending ? "Mengunggah…" : "Ganti KTP"}
            </button>
          )}
          {canDownload && <span className="text-[12.5px] text-muted">Unduhan tercatat di log aktivitas.</span>}
        </div>
      )}
    </NumberedSection>
  );
}
