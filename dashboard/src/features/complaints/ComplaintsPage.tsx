import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Camera, Eye, ImageOff, MapPin, Phone, X } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { usePrivateImage } from "@/lib/usePrivateImage";
import type { ComplaintCategory, ComplaintDetail, ComplaintList, ComplaintStatus, ComplaintType, RtSummary } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Input, nativeSelectClass, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, PageBody, PageHeader, Pagination, Segmented, SectionHeader } from "@/components/ui/Page";
import { ImageSkeleton, PanelSkeleton, RowsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useUrlState } from "@/lib/useUrlState";
import { CATEGORY_LABEL, EVENT_LABEL, STATUS_LABEL, STATUS_TONE, TYPE_LABEL } from "./labels";

const PAGE_SIZE = 20;
const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
type Tab = "all" | ComplaintStatus;
const TABS: Tab[] = ["all", "NEW", "IN_PROGRESS", "DONE", "REJECTED"];
const CATEGORIES = ["all", ...(Object.keys(CATEGORY_LABEL) as ComplaintCategory[])] as const;
const TYPES = ["all", ...(Object.keys(TYPE_LABEL) as ComplaintType[])] as const;

export function ComplaintsPage() {
  const me = useMe();
  const isRw = me.role === "RW_ADMIN";
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("id");
  const [tab, setTab] = useUrlState<Tab>("tab", "all", TABS);
  const [rtId, setRtId] = useUrlState<string>("rt", "all");
  const [category, setCategory] = useUrlState<"all" | ComplaintCategory>("kategori", "all", CATEGORIES);
  const [type, setType] = useUrlState<"all" | ComplaintType>("tipe", "all", TYPES);
  const [search, setSearch] = useUrlState<string>("q", "");
  const [q, setQ] = useState(search);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => q.trim() !== search && setSearch(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [tab, rtId, category, type, search]);

  const rts = useQuery({
    queryKey: ["rts"],
    queryFn: () => api<{ data: RtSummary[] }>("/rts"),
    enabled: isRw,
  });
  const list = useQuery({
    queryKey: ["complaints", { tab, rtId, category, type, search, page }],
    queryFn: () =>
      api<ComplaintList>("/complaints", {
        query: {
          status: tab === "all" ? undefined : tab,
          rtId: isRw && rtId !== "all" ? rtId : undefined,
          category: category === "all" ? undefined : category,
          type: type === "all" ? undefined : type,
          q: search,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    placeholderData: keepPreviousData,
  });

  const rows = list.data?.data ?? [];
  const counts = list.data?.meta.counts;
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0;
  // Tanpa pilihan di URL, panel menampilkan pengaduan pertama di daftar.
  const activeId = selectedId ?? rows[0]?.id ?? null;
  const select = (id: string) => setParams((p) => (p.set("id", id), p), { replace: true });

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Moderasi Laporan" }]} title="Moderasi Laporan Warga" />
      <PageBody className="gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Filter status"
            value={tab}
            onChange={setTab}
            options={TABS.map((t) => ({
              value: t,
              label: `${t === "all" ? "Semua" : STATUS_LABEL[t]}${counts ? ` · ${t === "all" ? total : counts[t]}` : ""}`,
            }))}
          />
          <div className="flex flex-wrap gap-2">
            {isRw && (
              <select aria-label="Filter RT" value={rtId} onChange={(e) => setRtId(e.target.value)} className={nativeSelectClass}>
                <option value="all">Semua RT</option>
                {rts.data?.data.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code}
                  </option>
                ))}
              </select>
            )}
            <select aria-label="Filter jenis" value={type} onChange={(e) => setType(e.target.value as typeof type)} className={nativeSelectClass}>
              <option value="all">Semua jenis</option>
              {Object.entries(TYPE_LABEL).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <select aria-label="Filter kategori" value={category} onChange={(e) => setCategory(e.target.value as typeof category)} className={nativeSelectClass}>
              <option value="all">Semua kategori</option>
              {Object.entries(CATEGORY_LABEL).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari judul / pelapor / PGD-…"
              aria-label="Cari pengaduan"
              className="w-[230px] bg-surface"
            />
          </div>
        </div>

        {list.isPending && <RowsSkeleton columns="84px minmax(0,1fr) 56px 90px" rows={6} label="Memuat pengaduan…" />}
        {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.data && !list.isPlaceholderData && rows.length === 0 && (
          <EmptyState
            title={
              tab !== "all" || rtId !== "all" || category !== "all" || type !== "all" || search.trim()
                ? "Tidak ada hasil untuk filter ini"
                : "Belum ada pengaduan"
            }
            action={
              tab !== "all" || rtId !== "all" || category !== "all" || type !== "all" || search.trim() ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTab("all");
                    setRtId("all");
                    setCategory("all");
                    setType("all");
                    setQ("");
                    setSearch("");
                  }}
                >
                  Tampilkan semua
                </Button>
              ) : undefined
            }
          >
            {tab !== "all" || rtId !== "all" || category !== "all" || type !== "all" || search.trim()
              ? "Coba reset filter atau ubah kata kunci pencarian."
              : "Pengaduan dikirim warga lewat aplikasi dan langsung masuk ke RT terkait."}
          </EmptyState>
        )}
        {list.data && rows.length > 0 && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <section className="flex flex-col gap-3">
              <div className="overflow-x-auto">
                <div className="flex min-w-[520px] flex-col">
                <div className="eyebrow grid grid-cols-[84px_minmax(0,1fr)_56px_90px] gap-3 border-b border-outline-variant py-2">
                  <span>No.</span>
                  <span>Pengaduan</span>
                  <span>RT</span>
                  <span>Status</span>
                </div>
                {rows.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => select(c.id)}
                    aria-current={activeId === c.id}
                    className={cn(
                      "grid grid-cols-[84px_minmax(0,1fr)_56px_90px] items-center gap-3 border-b border-outline-variant/30 py-3 text-left text-sm",
                      activeId === c.id ? "bg-surface" : "hover:bg-surface-container-low",
                    )}
                  >
                    <span className="font-mono text-xs text-muted">{c.code}</span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate font-semibold">{c.title}</span>
                      <span className="flex items-center gap-1 text-[12.5px] text-ink/60">
                        {c.typeLabel}
                        {c.type === "REPORT" ? ` · ${c.categoryLabel}` : ""} · {formatDateTime(c.createdAt)}
                        {c.photoCount > 0 && <Camera className="size-3.5" aria-label={`${c.photoCount} foto`} />}
                      </span>
                    </span>
                    <span className="font-bold">{c.rt.code.replace("RT ", "")}</span>
                    <span>
                      <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
                    </span>
                  </button>
                ))}
                </div>
              </div>
              <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.meta.total} onChange={setPage} />
            </section>

            {activeId && <SummaryPanel id={activeId} />}
          </div>
        )}
      </PageBody>
    </>
  );
}

// ───────────── Panel ringkas ─────────────

function SummaryPanel({ id }: { id: string }) {
  const detail = useQuery({
    queryKey: ["complaints", id],
    queryFn: () => api<ComplaintDetail>(`/complaints/${id}`),
  });
  const [full, setFull] = useState(false);
  const c = detail.data;

  return (
    <section className="civic-aside p-5 lg:sticky lg:top-[118px]">
      {detail.isPending && <PanelSkeleton label="Memuat detail pengaduan…" />}
      {detail.isError && <ErrorState error={detail.error} onRetry={() => detail.refetch()} />}
      {c && (
        <>
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-muted">{c.code}</span>
            <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
          </div>
          <h2 className="m-0 text-[26px] leading-tight">{c.title}</h2>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {[
              ["Pelapor", c.reporter.name],
              ["Wilayah", c.rt.code],
              ["Jenis", c.typeLabel],
              ...(c.type === "REPORT" ? [["Kategori", c.categoryLabel] as const] : []),
              ["Masuk", formatDateTime(c.createdAt)],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5">
                <span className="text-xs text-ink/60">{k}</span>
                <span className="font-semibold">{v}</span>
              </div>
            ))}
          </div>
          <p className="m-0 line-clamp-5 whitespace-pre-wrap text-sm leading-relaxed">{c.description}</p>
          {c.photos.length > 0 ? (
            <PhotoGrid complaintId={c.id} photos={c.photos} />
          ) : (
            <span className="flex items-center gap-2 text-[13px] text-muted">
              <ImageOff className="size-4" aria-hidden /> Tidak ada foto dari pelapor.
            </span>
          )}
          <button type="button" onClick={() => setFull(true)} className="self-start text-[13px] font-bold text-primary hover:underline">
            Lihat detail lengkap →
          </button>
          <Actions complaint={c} />
          <FullDetail complaint={c} open={full} onClose={() => setFull(false)} />
        </>
      )}
    </section>
  );
}

function Actions({ complaint: c }: { complaint: ComplaintDetail }) {
  const me = useMe();
  const [dialog, setDialog] = useState<ActionMode | null>(null);

  if (me.role === "RW_ADMIN") {
    return (
      <div className="flex items-center gap-2 border border-line bg-paper px-3 py-2 text-[13px]">
        <Eye className="size-4 flex-none" aria-hidden /> Mode lihat saja. Penanganan & penutupan dilakukan oleh pengurus {c.rt.code}.
      </div>
    );
  }
  if (!c.canResolve) {
    const closing = [...c.events].reverse().find((e) => e.action === "RESOLVE" || e.action === "REJECT");
    return (
      <div className="flex flex-col gap-1 border-t border-outline-variant pt-3 text-[13px] text-muted">
        <span>
          Pengaduan ini sudah ditutup
          {c.closedAt ? ` · ${formatDateTime(c.closedAt)}` : ""}.
        </span>
        {closing?.note && <span className="border-l-2 border-secondary-400 pl-2 text-ink/80">“{closing.note}”</span>}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2 border-t border-outline-variant pt-3">
      {c.canProcess && <Button onClick={() => setDialog("process")}>Proses</Button>}
      <Button variant="outline" onClick={() => setDialog("resolve")}>
        Tandai selesai
      </Button>
      <Button variant="danger" onClick={() => setDialog("reject")}>
        Tolak
      </Button>
      <ActionDialog complaint={c} mode={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}

// ───────────── Foto ─────────────

function PhotoThumb({ complaintId, photo, onOpen }: { complaintId: string; photo: string; onOpen: () => void }) {
  const { url, error } = usePrivateImage(`/complaints/${complaintId}/photos/${photo}`, photo);
  return (
    <button
      type="button"
      onClick={() => url && onOpen()}
      disabled={!url}
      aria-label="Perbesar foto"
      className="grid aspect-[4/3] place-items-center overflow-hidden border border-line bg-paper"
    >
      {url ? <img src={url} alt="" className="size-full object-cover" /> : error ? <ImageOff className="size-5 text-muted" /> : <ImageSkeleton />}
    </button>
  );
}

function PhotoGrid({ complaintId, photos }: { complaintId: string; photos: string[] }) {
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);
  // Zoom punya hook sendiri agar tidak bergantung blob URL milik thumb (yang bisa di-revoke saat unmount).
  const zoom = usePrivateImage(zoomPhoto ? `/complaints/${complaintId}/photos/${zoomPhoto}` : null, zoomPhoto);
  return (
    <>
      <div className="grid grid-cols-3 gap-1.5">
        {photos.map((p) => (
          <PhotoThumb key={p} complaintId={complaintId} photo={p} onOpen={() => setZoomPhoto(p)} />
        ))}
      </div>
      <Modal open={zoomPhoto !== null} onClose={() => setZoomPhoto(null)} title="Foto" size="lg">
        {zoom.url ? (
          <img src={zoom.url} alt="Foto pengaduan" className="mx-auto max-h-[70vh] max-w-full object-contain" />
        ) : zoom.error ? (
          <p className="m-0 text-sm text-muted">Gagal memuat foto.</p>
        ) : (
          <ImageSkeleton label="Memuat foto…" />
        )}
      </Modal>
    </>
  );
}

// ───────────── Detail lengkap ─────────────

function FullDetail({ complaint: c, open, onClose }: { complaint: ComplaintDetail; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={`${c.code} · ${c.title}`} size="xl">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="flex flex-col gap-2">
            <SectionHeader title="Isi pengaduan" />
            <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed">{c.description}</p>
            {c.location && (
              <span className="flex items-center gap-1.5 text-[13px]">
                <MapPin className="size-4 flex-none" aria-hidden /> {c.location}
              </span>
            )}
          </section>
          <section className="flex flex-col gap-2">
            <SectionHeader title={`Foto pelapor (${c.photos.length})`} />
            {c.photos.length ? <PhotoGrid complaintId={c.id} photos={c.photos} /> : <span className="text-[13px] text-muted">Tidak ada foto.</span>}
          </section>
          <section className="flex flex-col">
            <SectionHeader title="Riwayat penanganan" />
            {c.events.map((e, i) => (
              <div key={i} className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 border-b border-outline-variant/30 py-2.5 text-sm">
                <span className="text-[12.5px] text-muted">{formatDateTime(e.at)}</span>
                <span className="flex min-w-0 flex-col gap-1.5">
                  <span>
                    <strong>{EVENT_LABEL[e.action]}</strong> · {e.actor}
                  </span>
                  {e.note && <span className="border-l-2 border-secondary-400 pl-2 text-[13px] text-ink/80">“{e.note}”</span>}
                  {e.photos.length > 0 && <PhotoGrid complaintId={c.id} photos={e.photos} />}
                </span>
              </div>
            ))}
          </section>
        </div>
        <aside className="civic-aside self-start p-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-ink/60">Status</span>
            <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-ink/60">Pelapor</span>
            <Link to={`/warga/${c.reporter.householdId}`} className="font-bold hover:underline">
              {c.reporter.name}
            </Link>
            <span className="text-[12.5px] text-muted">
              {c.rt.code}
              {c.reporter.address && ` · ${c.reporter.address}`}
            </span>
          </div>
          {c.reporter.phone && (
            <div className="flex flex-col gap-1">
              <span className="text-xs text-ink/60">Kontak pelapor</span>
              <a href={`tel:${c.reporter.phone}`} className="flex items-center gap-1.5 font-mono font-semibold hover:underline">
                <Phone className="size-4" aria-hidden /> {c.reporter.phone}
              </a>
              <a
                href={`https://wa.me/${c.reporter.phone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] font-bold text-primary hover:underline"
              >
                Hubungi via WhatsApp →
              </a>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col">
              <span className="text-xs text-ink/60">Kategori</span>
              <span className="font-semibold">{c.categoryLabel}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-ink/60">Masuk</span>
              <span className="font-semibold">{formatDateTime(c.createdAt)}</span>
            </div>
          </div>
          <Actions complaint={c} />
        </aside>
      </div>
    </Modal>
  );
}

// ───────────── Dialog aksi ─────────────

type ActionMode = "process" | "resolve" | "reject";

const ACTION_COPY: Record<
  ActionMode,
  {
    title: string;
    description: string;
    confirm: string;
    noteLabel: string;
    done: string;
  }
> = {
  process: {
    title: "Proses pengaduan",
    description: "Status berubah menjadi Diproses dan pelapor melihat bahwa laporannya sedang ditangani.",
    confirm: "Mulai proses",
    noteLabel: "Catatan untuk pelapor (opsional)",
    done: "Pengaduan sedang diproses.",
  },
  resolve: {
    title: "Tandai selesai",
    description: "Tulis apa yang sudah dilakukan. Foto bukti boleh dilampirkan.",
    confirm: "Tandai selesai",
    noteLabel: "Catatan penyelesaian",
    done: "Pengaduan ditandai selesai.",
  },
  reject: {
    title: "Tolak pengaduan",
    description: "Pengaduan ditutup dan alasan penolakan terlihat oleh pelapor.",
    confirm: "Tolak pengaduan",
    noteLabel: "Alasan penolakan",
    done: "Pengaduan ditolak.",
  },
};

const noteFor = (mode: ActionMode) =>
  z.object({
    note:
      mode === "process"
        ? z.string().trim().max(1000, "Maksimal 1000 karakter.")
        : z.string().trim().min(5, "Minimal 5 karakter.").max(1000, "Maksimal 1000 karakter."),
  });

function ActionDialog({ complaint: c, mode, onClose }: { complaint: ComplaintDetail; mode: ActionMode | null; onClose: () => void }) {
  return (
    <Modal open={mode !== null} onClose={onClose} title={mode ? ACTION_COPY[mode].title : ""} size="sm">
      {/* Form dipasang ulang per aksi agar aturan catatan & isian selalu sesuai. */}
      {mode && <ActionForm key={mode} complaint={c} mode={mode} onClose={onClose} />}
    </Modal>
  );
}

function ActionForm({ complaint: c, mode, onClose }: { complaint: ComplaintDetail; mode: ActionMode; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const form = useForm<{ note: string }>({
    resolver: zodResolver(noteFor(mode)),
    defaultValues: { note: "" },
  });

  const addFiles = (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    const bad = picked.find((f) => !["image/jpeg", "image/png"].includes(f.type) || f.size > MAX_PHOTO_BYTES);
    if (bad) return setFileError(`"${bad.name}" harus JPG/PNG maksimal 5 MB.`);
    const next = [...files, ...picked];
    if (next.length > MAX_PHOTOS) return setFileError(`Maksimal ${MAX_PHOTOS} foto.`);
    setFileError(null);
    setFiles(next);
  };

  const submit = form.handleSubmit(async ({ note }) => {
    try {
      let updated: ComplaintDetail;
      if (mode === "resolve") {
        const body = new FormData();
        body.append("version", String(c.version));
        body.append("note", note);
        for (const f of files) body.append("files", f);
        updated = await api<ComplaintDetail>(`/complaints/${c.id}/resolve`, {
          method: "POST",
          form: body,
        });
      } else {
        updated = await api<ComplaintDetail>(`/complaints/${c.id}/${mode}`, {
          method: "POST",
          body: {
            version: c.version,
            ...(note || mode === "reject" ? { note } : {}),
          },
        });
      }
      qc.setQueryData(["complaints", c.id], updated);
      qc.invalidateQueries({ queryKey: ["complaints"], refetchType: "active" });
      toast.success(ACTION_COPY[mode].done);
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.code === "CONFLICT") {
        qc.invalidateQueries({ queryKey: ["complaints"] });
        toast.error(e.message);
        onClose();
      } else {
        form.setError("note", {
          message: e instanceof ApiError ? e.message : "Aksi gagal.",
        });
      }
    }
  });

  const copy = ACTION_COPY[mode];
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="m-0 text-[13px] text-muted">{copy.description}</p>
      <Field label={copy.noteLabel} error={form.formState.errors.note?.message} required={mode !== "process"}>
        {(p) => <Textarea {...p} {...form.register("note")} placeholder={mode === "process" ? "Mis. sudah dilaporkan ke petugas" : "Minimal 5 karakter"} />}
      </Field>
      {mode === "resolve" && (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Foto bukti (opsional, maks. {MAX_PHOTOS})</span>
          {files.map((f, i) => (
            <span key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 border border-line px-2 py-1.5 text-[13px]">
              <span className="truncate">{f.name}</span>
              <button type="button" aria-label={`Hapus ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                <X className="size-4" />
              </button>
            </span>
          ))}
          {files.length < MAX_PHOTOS && (
            <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 self-start border border-line px-3 text-[13px] font-semibold hover:bg-surface-container-low">
              <Camera className="size-4" aria-hidden /> Tambah foto
              <input
                type="file"
                accept="image/jpeg,image/png"
                multiple
                className="sr-only"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {fileError && <span className="text-[12.5px] text-secondary">{fileError}</span>}
        </div>
      )}
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" variant={mode === "reject" ? "accent" : "primary"} loading={form.formState.isSubmitting}>
          {copy.confirm}
        </Button>
      </div>
    </form>
  );
}
