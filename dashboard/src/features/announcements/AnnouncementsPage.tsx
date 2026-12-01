import { useEffect, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Check, ImagePlus, Lock, X } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { usePrivateImage } from "@/lib/usePrivateImage";
import type { Announcement, AnnouncementList, RtSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { ActionMenu } from "@/components/ui/Menu";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, PageBody, PageHeader, Pagination, SectionHeader, Segmented } from "@/components/ui/Page";
import { ImageSkeleton, ListSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";

const PAGE_SIZE = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const contentSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(150, "Judul maksimal 150 karakter."),
  body: z.string().trim().min(5, "Isi minimal 5 karakter.").max(5000, "Isi maksimal 5000 karakter."),
});
type Content = z.infer<typeof contentSchema>;

export function AnnouncementsPage() {
  const me = useMe();
  const [filter, setFilter] = useState<"all" | "RW" | "RT">("all");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter]);

  const list = useQuery({
    queryKey: ["announcements", { filter, page }],
    queryFn: () => api<AnnouncementList>("/announcements", { query: { from: filter === "all" ? undefined : filter, page, pageSize: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
  // Sebelum data datang, tebak dari izin agar formulir tidak muncul belakangan (server tetap yang memutuskan).
  const canSend = list.data?.meta.canSend ?? (me.role === "RW_ADMIN" || me.permissions.includes("announcement.send_rt"));

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Warta & Edaran" }]} title="Pusat Publikasi Warta & Edaran" />
      <PageBody>
        <div className={cn("grid grid-cols-1 items-start gap-6", canSend && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]")}>
          {canSend && <ComposeForm onPublished={() => setFilter("all")} />}

          <section className="flex flex-col gap-1">
            <SectionHeader
              title="Sudah terbit"
              action={
                <Segmented
                  label="Filter pembuat"
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "all", label: "Semua" },
                    { value: "RW", label: "Dari RW" },
                    { value: "RT", label: "Dari RT" },
                  ]}
                />
              }
            />
            {list.isPending && <ListSkeleton rows={4} label="Memuat pengumuman…" />}
            {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
            {list.data && !list.isPlaceholderData && list.data.data.length === 0 && (
              <EmptyState title="Belum ada pengumuman">Pengumuman yang diterbitkan tampil di aplikasi warga.</EmptyState>
            )}
            {list.data?.data.map((a) => (
              <AnnouncementItem key={a.id} item={a} />
            ))}
            {list.data && list.data.meta.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.meta.total} onChange={setPage} />}
          </section>
        </div>
      </PageBody>
    </>
  );
}

// ───────────── Form terbit ─────────────

function ComposeForm({ onPublished }: { onPublished: () => void }) {
  const me = useMe();
  const toast = useToast();
  const qc = useQueryClient();
  const isRw = me.role === "RW_ADMIN";
  const [scope, setScope] = useState<"all" | "pick">("all");
  const [picked, setPicked] = useState<string[]>([]);
  const [image, setImage] = useState<File | null>(null);
  const [confirm, setConfirm] = useState<Content | null>(null);
  const form = useForm<Content>({ resolver: zodResolver(contentSchema), defaultValues: { title: "", body: "" } });

  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts"), enabled: isRw });
  const targetQuery = !isRw || scope === "all" ? { targetAll: true } : { rtIds: picked.join(",") };
  const noTarget = isRw && scope === "pick" && picked.length === 0;
  const reach = useQuery({
    queryKey: ["announcements", "reach", targetQuery],
    queryFn: () => api<{ rts: number; households: number }>("/announcements/reach", { query: targetQuery }),
    enabled: !noTarget,
  });

  const targetLabel = !isRw
    ? `Warga ${me.rt?.code ?? "RT"}`
    : scope === "all"
      ? "Semua RT"
      : (rts.data?.data
          .filter((r) => picked.includes(r.id))
          .map((r) => r.code)
          .join(", ") ?? "");

  const publish = async (v: Content) => {
    const body = new FormData();
    body.append("title", v.title);
    body.append("body", v.body);
    if (isRw && scope === "all") body.append("targetAll", "true");
    if (isRw && scope === "pick") body.append("rtIds", picked.join(","));
    if (image) body.append("file", image);
    try {
      await api<Announcement>("/announcements", { method: "POST", form: body });
      toast.success("Pengumuman diterbitkan.");
      form.reset({ title: "", body: "" });
      setImage(null);
      setPicked([]);
      setScope("all");
      onPublished();
      await qc.invalidateQueries({ queryKey: ["announcements"] });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menerbitkan pengumuman.");
    }
  };

  return (
    <section className="civic-aside p-5 lg:sticky lg:top-[118px]">
      <h2 className="m-0 border-b border-outline-variant pb-2 text-[23px]">Buat pengumuman</h2>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((v) => {
          if (noTarget) return toast.error("Pilih minimal satu RT penerima.");
          setConfirm(v);
        })}
      >
        <Field label="Judul" error={form.formState.errors.title?.message} required>
          {(p) => <Input {...p} {...form.register("title")} placeholder="Kerja bakti Minggu pagi" maxLength={150} />}
        </Field>
        <Field label="Isi" error={form.formState.errors.body?.message} required>
          {(p) => <Textarea {...p} {...form.register("body")} placeholder="Tulis isi pengumuman…" className="min-h-32" maxLength={5000} />}
        </Field>
        <ImagePicker file={image} onChange={setImage} />

        <div className="flex flex-col gap-2">
          <span className="text-xs text-ink/70">Kirim ke</span>
          {isRw ? (
            <>
              <Segmented
                label="Penerima"
                value={scope}
                onChange={setScope}
                options={[
                  { value: "all", label: "Semua RT" },
                  { value: "pick", label: "Pilih RT" },
                ]}
              />
              {scope === "pick" && (
                <div className="flex flex-wrap gap-1.5">
                  {rts.data?.data.map((rt) => {
                    const on = picked.includes(rt.id);
                    return (
                      <button
                        key={rt.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPicked((p) => (on ? p.filter((x) => x !== rt.id) : [...p, rt.id]))}
                        className={cn(
                          "flex items-center gap-1 border px-2.5 py-1 text-[13px] font-semibold",
                          on ? "border-outline-variant bg-primary text-on-primary" : "border-line hover:bg-surface-container-low",
                        )}
                      >
                        {on && <Check className="size-3.5" />}
                        {rt.code}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2 border border-line bg-paper px-3 py-2 text-[13px]">
              <Lock className="size-4 flex-none" aria-hidden />
              <span>
                <strong>Warga {me.rt?.code}</strong>: pengurus RT hanya dapat mengirim ke warganya sendiri
              </span>
            </div>
          )}
          <span className="text-[13px] text-muted">
            Perkiraan penerima: <b className="text-ink">{noTarget ? "–" : reach.data ? `${reach.data.households} KK` : "…"}</b>
            {reach.data && !noTarget && isRw && ` di ${reach.data.rts} RT`}
          </span>
        </div>
        <Button type="submit" className="justify-start">
          Terbitkan
        </Button>
      </form>

      <ConfirmDialog
        open={confirm !== null}
        title="Terbitkan pengumuman?"
        confirmLabel="Terbitkan"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (confirm) await publish(confirm);
          setConfirm(null);
        }}
      >
        <strong>“{confirm?.title}”</strong> akan tampil di aplikasi warga <strong>{targetLabel}</strong>
        {reach.data && <> (±{reach.data.households} KK)</>}.
      </ConfirmDialog>
    </section>
  );
}

/** Gambar opsional (JPG/PNG ≤ 5 MB) dengan pratinjau. `existing` = gambar yang sudah tersimpan (mode ubah). */
function ImagePicker({
  file,
  onChange,
  existing,
  onRemoveExisting,
}: {
  file: File | null;
  onChange: (f: File | null) => void;
  existing?: string | null;
  onRemoveExisting?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const shown = preview ?? existing ?? null;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-ink/70">Gambar (opsional)</span>
      {shown ? (
        <div className="relative self-start">
          <img src={shown} alt="Pratinjau gambar pengumuman" className="max-h-44 max-w-full border border-line object-contain" />
          <button
            type="button"
            aria-label="Hapus gambar"
            onClick={() => (file ? onChange(null) : onRemoveExisting?.())}
            className="absolute right-1 top-1 grid size-7 place-items-center bg-primary text-on-primary"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 self-start border border-line px-3 text-[13px] font-semibold hover:bg-surface-container-low">
          <ImagePlus className="size-4" aria-hidden /> Tambah gambar
          <input
            type="file"
            accept="image/jpeg,image/png"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              if (!["image/jpeg", "image/png"].includes(f.type) || f.size > MAX_IMAGE_BYTES) return setError("Gambar harus JPG/PNG maksimal 5 MB.");
              setError(null);
              onChange(f);
            }}
          />
        </label>
      )}
      {error && <span className="text-[12.5px] text-secondary">{error}</span>}
    </div>
  );
}

// ───────────── Daftar ─────────────

function AnnouncementItem({ item: a }: { item: Announcement }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const image = usePrivateImage(a.hasImage ? `/announcements/${a.id}/image` : null, a.version);
  const moderating = a.canDelete && !a.canEdit;

  return (
    <article className="flex flex-col gap-1.5 border-b border-outline-variant/30 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
        <span className="flex flex-wrap gap-1.5">
          <span className="bg-primary px-2 py-0.5 font-semibold text-on-primary">Dari {a.from.type === "RW" ? "RW" : a.from.rt.code}</span>
          <span className="border border-line px-2 py-0.5">{a.categoryLabel}</span>
          <span className="border border-line px-2 py-0.5">{a.targets.all ? "Semua RT" : a.targets.rts.map((r) => r.code).join(" · ")}</span>
        </span>
        <span className="flex items-center gap-2 text-muted">
          {formatDateTime(a.publishedAt)}
          {a.editedAt && " · diubah"} · dibaca {a.readCount}/{a.recipientCount} KK
          {(a.canEdit || a.canDelete) && (
            <ActionMenu
              items={[
                { label: "Ubah", onSelect: () => setEditing(true), hidden: !a.canEdit },
                { label: moderating ? "Turunkan pengumuman" : "Hapus", onSelect: () => setDeleting(true), danger: true, hidden: !a.canDelete },
              ]}
            />
          )}
        </span>
      </div>
      <h3 className="m-0 text-xl">{a.title}</h3>
      <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-ink/80">{a.body}</p>
      {image.url && <img src={image.url} alt="" className="mt-1 max-h-64 max-w-full self-start border border-line object-contain" />}
      {a.hasImage && !image.url && !image.error && <ImageSkeleton className="mt-1 h-40 w-64 max-w-full" />}
      <span className="text-[12px] text-muted">oleh {a.author}</span>

      <EditDialog item={a} currentImage={image.url} open={editing} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={deleting}
        title={moderating ? "Turunkan pengumuman RT?" : "Hapus pengumuman?"}
        confirmLabel={moderating ? "Turunkan" : "Hapus"}
        danger
        onClose={() => setDeleting(false)}
        onConfirm={async () => {
          try {
            await api(`/announcements/${a.id}`, { method: "DELETE" });
            toast.success(moderating ? "Pengumuman diturunkan." : "Pengumuman dihapus.");
            await qc.invalidateQueries({ queryKey: ["announcements"] });
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal menghapus.");
          }
          setDeleting(false);
        }}
      >
        <strong>“{a.title}”</strong> tidak akan tampil lagi di aplikasi warga.
        {moderating && <> Pengumuman ini dibuat pengurus {a.from.type === "RT" ? a.from.rt.code : ""}.</>}
      </ConfirmDialog>
    </article>
  );
}

function EditDialog({ item: a, currentImage, open, onClose }: { item: Announcement; currentImage: string | null; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Ubah pengumuman" size="md">
      {/* Form dipasang ulang setiap dibuka agar isinya selalu dari data terbaru. */}
      {open && <EditForm item={a} currentImage={currentImage} onClose={onClose} />}
    </Modal>
  );
}

function EditForm({ item: a, currentImage, onClose }: { item: Announcement; currentImage: string | null; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const form = useForm<Content>({ resolver: zodResolver(contentSchema), defaultValues: { title: a.title, body: a.body } });

  const submit = form.handleSubmit(async (v) => {
    const body = new FormData();
    body.append("version", String(a.version));
    if (v.title !== a.title) body.append("title", v.title);
    if (v.body !== a.body) body.append("body", v.body);
    if (image) body.append("file", image);
    else if (removeImage) body.append("removeImage", "true");
    if ([...body.keys()].length === 1) return onClose(); // tidak ada perubahan
    try {
      await api<Announcement>(`/announcements/${a.id}`, { method: "PATCH", form: body });
      toast.success("Pengumuman diperbarui.");
      await qc.invalidateQueries({ queryKey: ["announcements"] });
      onClose();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menyimpan.");
      if (e instanceof ApiError && e.code === "CONFLICT") {
        await qc.invalidateQueries({ queryKey: ["announcements"] });
        onClose();
      }
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="m-0 text-[13px] text-muted">Penerima tidak bisa diubah. Warga melihat tanda “diubah” pada pengumuman ini.</p>
      <Field label="Judul" error={form.formState.errors.title?.message} required>
        {(p) => <Input {...p} {...form.register("title")} maxLength={150} />}
      </Field>
      <Field label="Isi" error={form.formState.errors.body?.message} required>
        {(p) => <Textarea {...p} {...form.register("body")} className="min-h-32" maxLength={5000} />}
      </Field>
      <ImagePicker
        file={image}
        onChange={(f) => {
          setImage(f);
          if (f) setRemoveImage(false);
        }}
        existing={removeImage ? null : currentImage}
        onRemoveExisting={() => setRemoveImage(true)}
      />
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Simpan perubahan
        </Button>
      </div>
    </form>
  );
}
