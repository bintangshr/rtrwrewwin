import { forwardRef, useEffect, useState, type InputHTMLAttributes } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FileText } from "lucide-react";
import { api, ApiError, downloadFile } from "@/lib/api";
import { cn } from "@/lib/cn";
import { rupiah } from "@/lib/format";
import { usePrivateImage } from "@/lib/usePrivateImage";
import type { ItemStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ImageSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { ITEM_STATUS, monthShort } from "./labels";

/** Input rupiah: menampilkan pemisah ribuan, nilai yang dikirim berupa angka. */
export const MoneyInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number | null; onChange: (v: number | null) => void }
>(function MoneyInput({ value, onChange, className, ...rest }, ref) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">Rp</span>
      <Input
        ref={ref}
        {...rest}
        inputMode="numeric"
        className={cn("pl-9 font-mono", className)}
        value={value === null ? "" : value.toLocaleString("id-ID")}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
          onChange(digits ? Number(digits) : null);
        }}
      />
    </div>
  );
});

/** Kotak status per periode (bulan / tahun / sekali bayar) di tabel status setoran. */
export function ItemBoxes({
  items,
  size = "sm",
}: {
  items: { period: string; label: string; status: ItemStatus; amount?: number }[];
  size?: "sm" | "md";
}) {
  return (
    <span className="flex gap-[3px]">
      {items.map((m) => (
        <span
          key={m.period}
          title={`${m.label}: ${ITEM_STATUS[m.status].label}${m.amount ? ` · ${rupiah(m.amount)}` : ""}`}
          role="img"
          aria-label={`${m.label}: ${ITEM_STATUS[m.status].label}`}
          className={cn(size === "sm" ? "h-4 w-[14px]" : "h-5 w-5", ITEM_STATUS[m.status].className)}
        />
      ))}
    </span>
  );
}

export function ItemLegend({ statuses }: { statuses: ItemStatus[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 text-[12px] text-muted">
      {statuses.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className={cn("h-3 w-3", ITEM_STATUS[s].className)} /> {ITEM_STATUS[s].label}
        </span>
      ))}
    </div>
  );
}

/** Label di atas tiap kotak, sejajar dengan ItemBoxes ukuran sm: huruf awal bulan (J F M …) atau 2 digit tahun. */
export function ItemBoxLabels({ items }: { items: { period: string }[] }) {
  return (
    <span className="flex gap-[3px]" aria-hidden>
      {items.map((m) => (
        <span key={m.period} className="w-[14px] text-center text-[10px] leading-none">
          {/^\d{4}-\d{2}$/.test(m.period) ? monthShort(m.period).charAt(0) : m.period === "ONCE" ? "" : `'${m.period.slice(2)}`}
        </span>
      ))}
    </span>
  );
}


/** Bukti (gambar/PDF) yang diambil dengan token: gambar ditampilkan, PDF diunduh. */
export function ProofPreview({ path, type, name }: { path: string; type: string | null; name: string }) {
  const toast = useToast();
  const isImage = type === "image/jpeg" || type === "image/png";
  const img = usePrivateImage(isImage ? path : null);
  const [zoom, setZoom] = useState(false);
  if (!isImage) {
    return (
      <Button size="sm" variant="outline" onClick={() => downloadFile(path, `${name}.pdf`).catch(() => toast.error("Gagal mengunduh bukti."))}>
        <FileText className="size-4" /> Unduh bukti (PDF)
      </Button>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => img.url && setZoom(true)}
        className="grid h-40 w-full place-items-center overflow-hidden border border-line bg-paper"
        aria-label="Perbesar bukti"
      >
        {img.url ? (
          <img src={img.url} alt={`Bukti ${name}`} className="size-full object-contain" />
        ) : img.error ? (
          <span className="text-[13px] text-muted">Gagal memuat bukti</span>
        ) : (
          <ImageSkeleton label="Memuat bukti…" />
        )}
      </button>
      <Modal open={zoom} onClose={() => setZoom(false)} title={`Bukti ${name}`} size="lg">
        {img.url && <img src={img.url} alt={`Bukti ${name}`} className="mx-auto max-h-[75vh] max-w-full object-contain" />}
      </Modal>
    </>
  );
}

/** Buka bukti di tab baru (gambar) atau unduh (PDF). */
export async function openProof(path: string, name: string) {
  // Jendela dibuka saat klik (sebelum await); dibuka setelah unduhan selesai akan diblokir popup blocker.
  const win = window.open("", "_blank");
  if (win) win.opener = null;
  try {
    const res = await api<Response>(path, { raw: true });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    if (blob.type === "application/pdf" || !win) {
      win?.close();
      Object.assign(document.createElement("a"), {
        href: url,
        download: `${name}.${blob.type === "application/pdf" ? "pdf" : "jpg"}`,
      }).click();
    } else {
      win.location.href = url;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (e) {
    win?.close();
    throw e;
  }
}

const noteSchema = z.object({ note: z.string().trim().min(5, "Minimal 5 karakter.").max(500, "Maksimal 500 karakter.") });

/** Dialog alasan (tolak / batalkan). */
export function NoteDialog({
  open,
  title,
  description,
  label,
  confirmLabel,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  description: string;
  label: string;
  confirmLabel: string;
  onClose: () => void;
  onSubmit: (note: string) => Promise<void>;
}) {
  const form = useForm<{ note: string }>({ resolver: zodResolver(noteSchema), defaultValues: { note: "" } });
  useEffect(() => {
    if (open) form.reset({ note: "" });
  }, [open, form]);
  const submit = form.handleSubmit(async ({ note }) => {
    try {
      await onSubmit(note);
    } catch (e) {
      form.setError("note", { message: e instanceof ApiError ? e.message : "Aksi gagal." });
    }
  });
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="m-0 text-[13px] text-muted">{description}</p>
        <Field label={label} error={form.formState.errors.note?.message} required>
          {(p) => <Textarea {...p} {...form.register("note")} placeholder="Minimal 5 karakter" />}
        </Field>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="accent" loading={form.formState.isSubmitting}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
