import { useEffect, useState } from "react";
import { Link } from "react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MapPin, Phone } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { FEATURES } from "@/lib/features";
import { formatDateTime } from "@/lib/format";
import type { RtSummary } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, nativeSelectClass, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, PageBody, PageHeader, Pagination, Segmented } from "@/components/ui/Page";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { emergencyPlace, senderName, STATUS_LABEL, STATUS_TONE, type Emergency, type EmergencyList, type EmergencyStatus } from "./types";

const PAGE_SIZE = 20;
/** Peringatan aktif harus cepat terlihat walau pengurus tidak me-refresh halaman. */
const REFRESH_MS = 30_000;
type Tab = "all" | EmergencyStatus;
const TABS: Tab[] = ["ACTIVE", "HANDLING", "all", "RESOLVED", "CANCELLED"];

export function EmergenciesPage() {
  const me = useMe();
  const isRw = me.role === "RW_ADMIN";
  const [tab, setTab] = useState<Tab>("ACTIVE");
  const [rtId, setRtId] = useState("all");
  const [page, setPage] = useState(1);
  const [resolving, setResolving] = useState<Emergency | null>(null);

  useEffect(() => setPage(1), [tab, rtId]);

  const rts = useQuery({
    queryKey: ["rts"],
    queryFn: () => api<{ data: RtSummary[] }>("/rts"),
    enabled: isRw,
  });
  const list = useQuery({
    queryKey: ["emergencies", { tab, rtId, page }],
    queryFn: () =>
      api<EmergencyList>("/emergencies", {
        query: {
          status: tab === "all" ? undefined : tab,
          rtId: isRw && rtId !== "all" ? rtId : undefined,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });

  const rows = list.data?.data ?? [];
  const active = list.data?.meta.active ?? 0;
  // Data placeholder milik filter sebelumnya: jangan dibaca sebagai "kosong" untuk filter baru.
  const stale = list.isPlaceholderData;

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Kamtibmas" }]} title="Insiden & Darurat SOS" />
      <PageBody className="gap-5">
        <section className="civic-card flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between md:p-6">
          <div>
            <div className="eyebrow text-primary">Posko Induk · Kamtibmas</div>
            <h2 className="m-0 text-lg font-bold">Log Insiden & Dispatch Satpam</h2>
            <p className="m-0 mt-1 text-sm text-on-surface-variant">
              Tiket SOS warga masuk di sini. Pantau CCTV di Pusat Komando setelah personil dikirim.
            </p>
          </div>
          {FEATURES.cctv && (
            <Link
              to="/cctv"
              className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary shadow-sm hover:bg-primary-container"
            >
              Buka Pusat Komando CCTV
            </Link>
          )}
        </section>
        {active > 0 && (
          <div role="status" className="civic-callout civic-callout-urgent text-sm font-semibold">
            {active} peringatan darurat belum selesai. Warga RW lainnya sudah menerima notifikasi; tekan “Saya tangani” saat menuju lokasi, lalu tandai
            selesai setelah aman.
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Filter status"
            value={tab}
            onChange={setTab}
            options={TABS.map((t) => ({ value: t, label: t === "all" ? "Semua" : t === "ACTIVE" ? "Terbuka" : STATUS_LABEL[t] }))}
          />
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
        </div>

        {(list.isPending || (stale && rows.length === 0)) && (
          <RowsSkeleton columns="minmax(0,1fr) 72px 150px 110px" rows={5} label="Memuat peringatan…" />
        )}
        {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.data && !stale && rows.length === 0 && (
          <EmptyState
            title={
              tab !== "ACTIVE" || rtId !== "all"
                ? "Tidak ada hasil untuk filter ini"
                : tab === "ACTIVE"
                  ? "Tidak ada peringatan aktif"
                  : "Belum ada peringatan"
            }
            action={
              tab !== "ACTIVE" || rtId !== "all" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTab("ACTIVE");
                    setRtId("all");
                  }}
                >
                  Tampilkan aktif
                </Button>
              ) : undefined
            }
          >
            {tab !== "ACTIVE" || rtId !== "all"
              ? "Coba reset filter untuk melihat peringatan lain."
              : "Peringatan dikirim warga lewat tombol darurat di aplikasi dan langsung diteruskan ke warga RW lainnya."}
          </EmptyState>
        )}
        {list.data && rows.length > 0 && (
          <section className={`civic-table-wrap flex flex-col px-4 transition-opacity ${stale ? "opacity-50" : ""}`} aria-busy={stale}>
            <div className="overflow-x-auto">
              <div className="min-w-[640px]">
                <div className="eyebrow grid grid-cols-[minmax(0,1fr)_72px_150px_110px] gap-3 border-b border-outline-variant bg-[color-mix(in_srgb,var(--surface)_45%,var(--paper))] py-2.5">
                  <span>Peringatan</span>
                  <span>RT</span>
                  <span>Waktu</span>
                  <span>Status</span>
                </div>
                {rows.map((e) => (
                  <EmergencyRow key={e.id} emergency={e} onResolve={() => setResolving(e)} />
                ))}
              </div>
            </div>
            <div className="pt-3">
              <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.meta.total} onChange={setPage} />
            </div>
          </section>
        )}
      </PageBody>
      <ResolveDialog emergency={resolving} onClose={() => setResolving(null)} />
    </>
  );
}

function EmergencyRow({ emergency: e, onResolve }: { emergency: Emergency; onResolve: () => void }) {
  const address = emergencyPlace(e);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_72px_150px_110px] items-start gap-3 border-b border-outline-variant/30 py-3 text-sm">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="font-semibold">{e.categoryLabel}</span>
        {e.message && <span className="whitespace-pre-wrap">{e.message}</span>}
        <span className="flex items-center gap-1 text-[12.5px] text-ink/70">
          {senderName(e.sender)}
          {address && (
            <>
              <MapPin className="size-3.5 flex-none" aria-hidden /> {address}
            </>
          )}
        </span>
        {e.sender.phone && (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
            <a href={`tel:${e.sender.phone}`} className="flex items-center gap-1 font-semibold text-primary hover:underline">
              <Phone className="size-3.5 flex-none" aria-hidden /> {e.sender.phone}
            </a>
            <a href={`https://wa.me/${e.sender.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
              WhatsApp →
            </a>
          </span>
        )}
        {e.handledBy && (
          <span className="flex flex-wrap items-center gap-x-2 text-[12.5px] font-semibold text-on-surface">
            Ditangani {e.handledBy.name} ({e.handledBy.title}) · {formatDateTime(e.handledAt)}
            {e.handledBy.phone && (
              <a href={`tel:${e.handledBy.phone}`} className="font-semibold text-primary hover:underline">
                {e.handledBy.phone.replace(/^\+62/, "0")}
              </a>
            )}
          </span>
        )}
        {(e.status === "RESOLVED" || e.status === "CANCELLED") && (
          <span className="text-[12.5px] text-muted">
            {e.status === "RESOLVED" ? `Selesai oleh ${e.closedBy ?? "pengurus"}` : "Dibatalkan pengirim"} · {formatDateTime(e.closedAt)}
            {e.closeNote && `: “${e.closeNote}”`}
          </span>
        )}
        {(e.canCancel || e.canHandle || e.canResolve) && (
          <span className="mt-1 flex flex-wrap gap-2">
            {e.canCancel && <CancelButton emergency={e} />}
            {e.canHandle && <HandleButton emergency={e} />}
            {e.canResolve && !e.canCancel && (
              <Button size="sm" variant={e.canHandle ? "outline" : "accent"} onClick={onResolve}>
                Tandai selesai
              </Button>
            )}
          </span>
        )}
      </div>
      <span className="font-bold">{e.sender.rt.replace("RT ", "")}</span>
      <span className="text-[12.5px] text-muted">{formatDateTime(e.createdAt)}</span>
      <span>
        <Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>
      </span>
    </div>
  );
}

/** Pengirim membatalkan SOS-nya; warga lain diberi tahu "Dibatalkan". */
function CancelButton({ emergency: e }: { emergency: Emergency }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      loading={busy}
      onClick={async () => {
        if (!confirm("Batalkan peringatan ini? Warga lain akan diberi tahu bahwa SOS dibatalkan.")) return;
        setBusy(true);
        try {
          await api<Emergency>(`/emergencies/${e.id}/cancel`, { method: "POST" });
          toast.success("Peringatan dibatalkan. Warga lain sudah diberi tahu.");
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : "Gagal membatalkan.");
        } finally {
          setBusy(false);
          void qc.invalidateQueries({ queryKey: ["emergencies"] });
        }
      }}
    >
      Batalkan
    </Button>
  );
}

/** "Saya tangani": satu penangan per peringatan; pengirim & petugas lain diberi tahu. */
function HandleButton({ emergency: e }: { emergency: Emergency }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="accent"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api<Emergency>(`/emergencies/${e.id}/handle`, { method: "POST" });
          toast.success("Anda tercatat menangani peringatan ini. Pengirim dan petugas lain diberi tahu.");
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan.");
        } finally {
          setBusy(false);
          void qc.invalidateQueries({ queryKey: ["emergencies"] });
        }
      }}
    >
      Saya tangani
    </Button>
  );
}

const resolveSchema = z.object({ note: z.string().trim().max(300, "Maksimal 300 karakter.") });

function ResolveDialog({ emergency, onClose }: { emergency: Emergency | null; onClose: () => void }) {
  return (
    <Modal open={emergency !== null} onClose={onClose} title="Tandai selesai" size="sm">
      {emergency && <ResolveForm key={emergency.id} emergency={emergency} onClose={onClose} />}
    </Modal>
  );
}

function ResolveForm({ emergency: e, onClose }: { emergency: Emergency; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const form = useForm<{ note: string }>({ resolver: zodResolver(resolveSchema), defaultValues: { note: "" } });

  const submit = form.handleSubmit(async ({ note }) => {
    try {
      await api<Emergency>(`/emergencies/${e.id}/resolve`, { method: "POST", body: note ? { note } : {} });
      toast.success("Peringatan ditandai selesai. Warga RW lainnya diberi tahu.");
      onClose();
    } catch (err) {
      if (err instanceof ApiError && (err.code === "EMERGENCY_CLOSED" || err.status === 403 || err.status === 404)) {
        toast.error(err.message);
        onClose();
      } else {
        form.setError("note", { message: err instanceof ApiError ? err.message : "Gagal menyimpan." });
      }
    } finally {
      qc.invalidateQueries({ queryKey: ["emergencies"] });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="m-0 text-[13px] text-muted">
        {e.categoryLabel} dari {e.sender.name} ({e.sender.rt}). Warga RW lainnya akan menerima notifikasi bahwa kejadian ini sudah ditangani. Pengirim
        belum diberi tahu otomatis, jadi kabari langsung lewat telepon atau WhatsApp.
      </p>
      <Field label="Catatan (opsional)" error={form.formState.errors.note?.message}>
        {(p) => <Textarea {...p} {...form.register("note")} maxLength={300} placeholder="Mis. sudah dibantu petugas keamanan RW" />}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" variant="accent" loading={form.formState.isSubmitting}>
          Tandai selesai
        </Button>
      </div>
    </form>
  );
}
