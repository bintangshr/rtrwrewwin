import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import SignaturePad from "signature_pad";
import { ImageUp, PenTool, Upload } from "lucide-react";
import { useAuth, useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateTime, isRwFull } from "@/lib/format";
import type { LetterSettings } from "@/lib/types";
import { usePrivateImage } from "@/lib/usePrivateImage";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input } from "@/components/ui/Field";
import { PageBody, PageHeader } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { ImageSkeleton } from "@/components/ui/Skeleton";
import { SettingsSection, SubHeading } from "./components";
import { SignatureSizeSettings } from "./SignatureSizeSettings";

const MAX_BYTES = 1024 * 1024;
type SignatureStatus = { hasSignature: boolean; signature: { id: string; source: "UPLOAD" | "DRAW"; createdAt: string } | null };

export function SignatureSettingsPage() {
  const me = useMe();
  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Setting" }, { label: "Tanda tangan" }]} title="Tanda tangan" />
      <PageBody>
        <SettingsSection title="Tanda tangan digital" description="Dipakai saat Anda menekan TTD pada permohonan surat. Disimpan per akun.">
          <MySignature />
          {isRwFull(me) && <RwLetterSettings />}
        </SettingsSection>
      </PageBody>
    </>
  );
}

function MySignature() {
  const me = useMe();
  const { reloadMe } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [mode, setMode] = useState<"upload" | "draw">("upload");
  const status = useQuery({ queryKey: ["me", "signature"], queryFn: () => api<SignatureStatus>("/me/signature") });
  const sig = status.data?.signature;
  const image = usePrivateImage(sig ? "/me/signature/image" : null, sig?.id);

  const afterSave = async (message: string) => {
    await qc.invalidateQueries({ queryKey: ["me", "signature"] });
    await reloadMe();
    toast.success(message);
  };
  const onError = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Gagal menyimpan tanda tangan.");

  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return api("/me/signature", { method: "PUT", form });
    },
    onSuccess: () => afterSave("Tanda tangan disimpan."),
    onError,
  });
  const saveDrawing = useMutation({
    mutationFn: (dataUrl: string) => api("/me/signature", { method: "PUT", body: { dataUrl } }),
    onSuccess: () => afterSave("Tanda tangan disimpan."),
    onError,
  });
  const [confirmRemove, setConfirmRemove] = useState(false);
  const remove = useMutation({
    mutationFn: () => api("/me/signature", { method: "DELETE" }),
    onSuccess: () => afterSave("Tanda tangan dihapus."),
    onError,
  });

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "image/png") return toast.error("File harus berupa gambar PNG.");
    if (file.size > MAX_BYTES) return toast.error("Ukuran gambar maksimal 1 MB.");
    upload.mutate(file);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex"
          role="tablist"
          aria-label="Cara menyimpan tanda tangan"
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            const next = mode === "upload" ? "draw" : "upload";
            setMode(next);
            document.getElementById(`sig-tab-${next}`)?.focus();
          }}
        >
          {(
            [
              ["upload", "Unggah PNG", ImageUp],
              ["draw", "Gambar langsung", PenTool],
            ] as const
          ).map(([key, label, Icon], i) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`sig-tab-${key}`}
              aria-selected={mode === key}
              aria-controls="sig-panel"
              tabIndex={mode === key ? 0 : -1}
              onClick={() => setMode(key)}
              className={cn(
                "flex items-center gap-2 border border-outline-variant px-3.5 py-2 text-[13px] font-bold",
                i > 0 && "-ml-px",
                mode === key ? "bg-primary text-on-primary" : "hover:bg-surface-container-low",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </button>
          ))}
        </div>
        <span className="text-[12.5px] text-muted">
          {sig ? `Tersimpan ${formatDateTime(sig.createdAt)} · ${sig.source === "DRAW" ? "digambar" : "diunggah"}` : "Belum ada tanda tangan"}
        </span>
      </div>

      <div id="sig-panel" role="tabpanel" aria-labelledby={`sig-tab-${mode}`}>
        {mode === "upload" ? (
          <label
            className={cn(
              "relative grid min-h-[200px] cursor-pointer place-items-center border border-dashed border-outline-variant/50 bg-surface p-4 text-center hover:bg-surface-container-low",
              upload.isPending && "pointer-events-none opacity-60",
            )}
          >
            <input
              type="file"
              accept="image/png"
              className="sr-only"
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {status.isPending || (sig && !image.url && !image.error) ? (
              <ImageSkeleton className="h-[150px] w-full max-w-[320px]" label="Memuat tanda tangan…" />
            ) : image.url ? (
              <span className="flex flex-col items-center gap-2">
                <img src={image.url} alt="Tanda tangan tersimpan" className="max-h-[140px] max-w-full object-contain dark:invert" />
                <span className="text-[12.5px] text-muted">Tanda tangan tersimpan · klik untuk ganti</span>
              </span>
            ) : (
              <span className="flex flex-col items-center gap-1.5">
                <Upload className="size-6" aria-hidden />
                <span className="text-sm font-semibold">Klik untuk pilih file .png</span>
                <span className="text-[12.5px] text-muted">Latar transparan disarankan · maks. 1 MB</span>
              </span>
            )}
          </label>
        ) : (
          <DrawPad
            saving={saveDrawing.isPending}
            defaultName={me.name}
            onSave={(d) => saveDrawing.mutate(d)}
          />
        )}
      </div>

      {sig && (
        <div>
          <Button size="sm" variant="danger" loading={remove.isPending} onClick={() => setConfirmRemove(true)}>
            Hapus tanda tangan
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirmRemove}
        danger
        title="Hapus tanda tangan?"
        confirmLabel="Hapus"
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => remove.mutateAsync()}
      >
        Surat yang sudah terbit tidak berubah, tetapi Anda tidak bisa menandatangani surat baru sampai menyimpan tanda tangan lagi.
      </ConfirmDialog>
    </div>
  );
}

function captionedPng(src: HTMLCanvasElement, caption: string | null) {
  if (!caption) return src.toDataURL("image/png");
  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext("2d");
  if (!ctx) return src.toDataURL("image/png");
  ctx.drawImage(src, 0, 0);
  const ratio = src.offsetWidth > 0 ? src.width / src.offsetWidth : 1;
  ctx.font = `600 ${13 * ratio}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = "#1f2230";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(caption, src.width / 2, src.height - 8 * ratio);
  return out.toDataURL("image/png");
}

function DrawPad({
  onSave,
  saving,
  defaultName,
}: {
  onSave: (dataUrl: string) => void;
  saving: boolean;
  defaultName: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const [empty, setEmpty] = useState(true);
  const [withName, setWithName] = useState(true);
  const [name, setName] = useState(defaultName);

  useEffect(() => {
    const canvas = canvasRef.current!;
    // Sesuaikan resolusi kanvas dengan layar agar garis tidak buram.
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    canvas.getContext("2d")!.scale(ratio, ratio);
    // Tinta selalu gelap & latar transparan → hasil PNG cocok untuk surat.
    const pad = new SignaturePad(canvas, { penColor: "#1f2230", minWidth: 0.8, maxWidth: 2.4 });
    pad.addEventListener("endStroke", () => setEmpty(pad.isEmpty()));
    padRef.current = pad;
    return () => pad.off();
  }, []);

  return (
    <div className="flex flex-col gap-2.5">
      <canvas ref={canvasRef} aria-label="Area menggambar tanda tangan" className="h-[200px] w-full touch-none border border-outline-variant bg-white" />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={withName}
          onChange={(e) => setWithName(e.target.checked)}
        />
        <span>
          Tampilkan nama di bawah TTD
          <span className="block text-[12.5px] text-muted">Boleh dimatikan bila nama sudah ada di template surat.</span>
        </span>
      </label>
      {withName && (
        <Field label="Nama di bawah tanda tangan">
          {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} placeholder="Kosongkan bila tanpa nama" />}
        </Field>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[12.5px] text-muted">Gambar dengan mouse, pena, atau jari di layar sentuh.</span>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              padRef.current?.clear();
              setEmpty(true);
            }}
          >
            Hapus
          </Button>
          <Button
            size="sm"
            loading={saving}
            disabled={empty}
            onClick={() => {
              const canvas = canvasRef.current;
              if (!padRef.current || !canvas) return;
              const caption = withName ? name.trim() : "";
              onSave(captionedPng(canvas, caption || null));
            }}
          >
            Simpan tanda tangan
          </Button>
        </div>
      </div>
    </div>
  );
}

const formatSchema = z.object({
  letterNumberFormat: z
    .string()
    .trim()
    .min(4, "Terlalu pendek.")
    .max(100)
    .refine((v) => v.includes("{no}"), "Wajib memuat {no}."),
});

function RwLetterSettings() {
  const toast = useToast();
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ["settings", "signature"], queryFn: () => api<LetterSettings>("/settings/signature") });
  const stamp = usePrivateImage(settings.data?.hasStamp ? "/settings/signature/stamp" : null, settings.data?.updatedAt);
  const form = useForm<z.infer<typeof formatSchema>>({
    resolver: zodResolver(formatSchema),
    values: { letterNumberFormat: settings.data?.letterNumberFormat ?? "" },
  });

  const onSaved = (data: LetterSettings, message: string) => {
    qc.setQueryData(["settings", "signature"], data);
    toast.success(message);
  };
  const uploadStamp = useMutation({
    mutationFn: (file: File) => {
      const f = new FormData();
      f.append("file", file);
      return api<LetterSettings>("/settings/signature/stamp", { method: "PUT", form: f });
    },
    onSuccess: (d) => onSaved(d, "Cap RW disimpan."),
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Gagal mengunggah cap."),
  });

  const saveFormat = form.handleSubmit(async (v) => {
    try {
      onSaved(await api<LetterSettings>("/settings/signature", { method: "PUT", body: v }), "Format nomor surat disimpan.");
    } catch (e) {
      form.setError("letterNumberFormat", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });

  const tokens = settings.data?.letterNumberTokens ?? {};
  return (
    <div className="flex flex-col gap-4 pt-2">
      <SubHeading>Pengaturan RW</SubHeading>
      <div className="flex flex-col gap-2">
        <span className="text-xs text-ink/70">Cap / stempel RW (.png)</span>
        <div className="flex items-center gap-4">
          <div className="grid size-[120px] place-items-center border border-dashed border-outline-variant/50 bg-surface">
            {stamp.url ? (
              <img src={stamp.url} alt="Cap RW" className="max-h-[110px] max-w-[110px] object-contain" />
            ) : settings.isPending || (settings.data?.hasStamp && !stamp.error) ? (
              <ImageSkeleton className="size-[110px]" label="Memuat cap…" />
            ) : (
              <span className="px-2 text-center text-[11px] text-muted">belum ada cap</span>
            )}
          </div>
          <label className="cursor-pointer">
            <input
              type="file"
              accept="image/png"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.type !== "image/png") return toast.error("Cap harus berupa gambar PNG.");
                if (f.size > MAX_BYTES) return toast.error("Ukuran gambar maksimal 1 MB.");
                uploadStamp.mutate(f);
              }}
            />
            <span className="inline-flex min-h-8 items-center border border-outline-variant px-3 text-[13px] font-bold hover:bg-surface-container-low">
              {uploadStamp.isPending ? "Mengunggah…" : settings.data?.hasStamp ? "Ganti cap" : "Unggah cap"}
            </span>
          </label>
        </div>
      </div>

      {settings.data && <SignatureSizeSettings settings={settings.data} stampUrl={stamp.url ?? null} />}

      <form onSubmit={saveFormat} noValidate className="flex flex-col gap-3">
        <Field
          label="Format nomor surat"
          error={form.formState.errors.letterNumberFormat?.message}
          hint={settings.data ? `Contoh hasil: ${settings.data.letterNumberExample}` : undefined}
        >
          {(p) => <Input {...p} {...form.register("letterNumberFormat")} className="font-mono" />}
        </Field>
        <div className="flex flex-wrap gap-1.5 text-[12px]">
          {Object.entries(tokens).map(([k, desc]) => (
            <button
              key={k}
              type="button"
              title={desc}
              onClick={() => form.setValue("letterNumberFormat", `${form.getValues("letterNumberFormat")}{${k}}`, { shouldDirty: true })}
              className="border border-line px-2 py-0.5 font-mono hover:bg-surface-container-low"
            >
              {`{${k}}`}
            </button>
          ))}
        </div>
        <div>
          <Button type="submit" loading={form.formState.isSubmitting} disabled={!form.formState.isDirty}>
            Simpan format
          </Button>
        </div>
      </form>
    </div>
  );
}
