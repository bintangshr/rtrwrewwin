import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { LetterListItem, LetterStatus, Paginated, RtSummary } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input, nativeSelectClass } from "@/components/ui/Field";
import { EmptyState, ErrorState, PageBody, PageHeader, Pagination, Segmented } from "@/components/ui/Page";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useUrlState } from "@/lib/useUrlState";
import { STATUS_LABEL, STATUS_TONE } from "./labels";

const PAGE_SIZE = 20;
const STEPS = ["1 · Warga ajukan", "2 · TTD Ketua RT", "3 · TTD RW", "4 · Terkirim ke warga"];
type Tab = "mine" | "all" | LetterStatus;
const TABS = ["mine", "all", ...(Object.keys(STATUS_LABEL) as LetterStatus[])] as const satisfies readonly Tab[];

type LetterList = Paginated<LetterListItem> & { meta: { waitingForMe: number } };

export function LettersPage() {
  const me = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const isRw = me.role === "RW_ADMIN";
  const [tab, setTab] = useUrlState<Tab>("tab", "mine", TABS);
  const [rtId, setRtId] = useUrlState<string>("rt", "all");
  const [search, setSearch] = useUrlState<string>("q", "");
  const [q, setQ] = useState(search);
  const [page, setPage] = useState(1);
  const [bulkOpen, setBulkOpen] = useState(false);
  /** Default: hanya surat yang sudah ditandai diperiksa. Centang untuk sertakan yang belum. */
  const [includeUnchecked, setIncludeUnchecked] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => q.trim() !== search && setSearch(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [tab, rtId, search]);

  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts"), enabled: isRw });
  const list = useQuery({
    queryKey: ["letters", { tab, rtId, search, page }],
    queryFn: () =>
      api<LetterList>("/letters", {
        query: {
          ...(tab === "mine" ? { mine: true } : tab !== "all" ? { status: tab } : {}),
          ...(isRw && rtId !== "all" ? { rtId } : {}),
          q: search,
          page,
          pageSize: PAGE_SIZE,
        },
      }),
    placeholderData: keepPreviousData,
  });
  const waiting = list.data?.meta.waitingForMe ?? 0;

  // Daftar yang akan ditandatangani diambil saat dialog dibuka dan ditampilkan; yang dikirim ke server
  // hanya ID yang terlihat di dialog, bukan daftar baru saat tombol ditekan.
  const bulk = useQuery({
    queryKey: ["letters", "bulk-sign"],
    queryFn: () =>
      api<LetterList>("/letters", {
        query: { mine: true, status: "WAIT_RW", pageSize: 50 },
      }),
    enabled: bulkOpen && me.hasActiveSignature,
    staleTime: 0,
  });
  // `needsAction` dari API = canSign (giliran RW). Default hanya yang sudah rwChecked.
  const bulkCandidates = (bulk.data?.data ?? []).filter((l) => l.status === "WAIT_RW" && l.needsAction);
  const bulkItems = includeUnchecked ? bulkCandidates : bulkCandidates.filter((l) => l.rwChecked);
  const uncheckedCount = bulkCandidates.filter((l) => !l.rwChecked).length;
  const bulkTotalWaiting = bulk.data?.meta.waitingForMe ?? waiting;

  const signAll = async () => {
    if (!me.hasActiveSignature) {
      navigate("/setting/tanda-tangan");
      return;
    }
    const ids = bulkItems.map((l) => l.id);
    if (!ids.length) return;
    try {
      let signed = 0;
      let failed = 0;
      let firstError = "";
      // Ulangi batch (maks 50/request) selama antrean masih ada dan opsi filter sama.
      for (let guard = 0; guard < 20; guard++) {
        const page = await api<LetterList>("/letters", {
          query: { mine: true, status: "WAIT_RW", pageSize: 50 },
        });
        const candidates = page.data.filter((l) => l.status === "WAIT_RW" && l.needsAction);
        const batch = (includeUnchecked ? candidates : candidates.filter((l) => l.rwChecked)).map((l) => l.id);
        if (!batch.length) break;
        const r = await api<{
          signed: number;
          failed: number;
          results: { ok: boolean; message?: string }[];
        }>("/letters/sign", { method: "POST", body: { ids: batch } });
        signed += r.signed;
        failed += r.failed;
        if (!firstError) firstError = r.results.find((x) => !x.ok)?.message ?? "";
        if (r.signed === 0) break;
      }
      if (failed) toast.error(`${signed} surat ditandatangani, ${failed} gagal: ${firstError}`);
      else toast.success(`${signed} surat ditandatangani & dikirim ke warga.`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "TTD massal gagal.");
      if (e instanceof ApiError && e.code === "SIGNATURE_REQUIRED") navigate("/setting/tanda-tangan");
    } finally {
      await qc.invalidateQueries({ queryKey: ["letters"] });
    }
  };

  const tabs: { value: Tab; label: string }[] = [
    { value: "mine", label: waiting ? `Perlu Anda · ${waiting}` : "Perlu Anda" },
    { value: "all", label: "Semua" },
    { value: "WAIT_RT", label: "Menunggu RT" },
    { value: "WAIT_RW", label: "Menunggu RW" },
    { value: "REVISION_CITIZEN", label: "Revisi warga" },
    { value: "SIGNED", label: "Selesai" },
    { value: "REJECTED", label: "Ditolak" },
  ];

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Approval Surat" }]} title="Verifikasi & Approval Surat" />
      <PageBody className="gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <ol className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Alur TTD surat">
              {STEPS.map((s, i) => {
                const active =
                  tab === "SIGNED"
                    ? i === 3
                    : tab === "WAIT_RW"
                      ? i === 2
                      : tab === "WAIT_RT" || tab === "mine"
                        ? i === 1
                        : tab === "REVISION_CITIZEN"
                          ? i === 0
                          : tab === "all" || tab === "REJECTED"
                            ? false
                            : i === 1;
                return (
                  <li
                    key={s}
                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ${
                      active ? "bg-primary text-on-primary shadow-sm" : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    <span className={active ? "text-on-primary/70" : "text-outline"}>{i + 1} · </span>
                    {s.replace(/^\d+ · /, "")}
                  </li>
                );
              })}
            </ol>
            <span className="text-[12.5px] text-on-surface-variant">
              Alur sama seperti di aplikasi warga (tracker status). Revisi dikembalikan satu langkah: RW → RT, RT → warga.
            </span>
          </div>
          {isRw && (
            <div className="flex max-w-sm flex-col items-stretch gap-1.5 sm:items-end">
              {!me.hasActiveSignature ? (
                <>
                  <Button variant="outline" onClick={() => navigate("/setting/tanda-tangan")}>
                    Aktifkan tanda tangan dulu
                  </Button>
                  <span className="text-[12px] text-on-surface-variant sm:text-right">
                    TTD massal membutuhkan tanda tangan aktif di Pengaturan.
                  </span>
                </>
              ) : (
                <Button
                  disabled={!waiting}
                  onClick={() => {
                    setIncludeUnchecked(false);
                    setBulkOpen(true);
                  }}
                >
                  {waiting > 50 ? `TTD massal (maks. 50 / batch · ${waiting} antre)` : `TTD semua yang siap (${waiting})`}
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Filter status" value={tab} onChange={setTab} options={tabs} />
          <div className="flex flex-wrap gap-2">
            {isRw && (
              <select
                aria-label="Filter RT"
                value={rtId}
                onChange={(e) => setRtId(e.target.value)}
                className={nativeSelectClass}
              >
                <option value="all">Semua RT</option>
                {rts.data?.data.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code}
                  </option>
                ))}
              </select>
            )}
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari pemohon / jenis / nomor"
              aria-label="Cari surat"
              className="w-[240px] bg-surface"
            />
          </div>
        </div>

        {list.isPending && <RowsSkeleton columns="96px minmax(0,1.2fr) minmax(0,1fr) 140px 170px" minWidth={780} rows={6} label="Memuat surat…" />}
        {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.data && !list.isPlaceholderData && list.data.data.length === 0 && (
          <EmptyState
            title={tab === "mine" ? "Tidak ada antrean untuk Anda" : "Belum ada surat"}
            action={
              tab !== "all" || rtId !== "all" || q.trim() ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setTab("all");
                    setRtId("all");
                    setQ("");
                  }}
                >
                  Tampilkan semua
                </Button>
              ) : undefined
            }
          >
            {tab === "mine"
              ? "Antrean TTD Anda kosong. Filter lain atau daftar semua jika ingin meninjau riwayat."
              : "Permohonan diajukan warga lewat aplikasi."}
          </EmptyState>
        )}
        {list.data && list.data.data.length > 0 && (
          <>
            <div className="civic-table-wrap flex flex-col overflow-x-auto px-4">
              <div className="eyebrow grid min-w-[780px] grid-cols-[96px_minmax(0,1.2fr)_minmax(0,1fr)_140px_170px] gap-3 border-b border-outline-variant bg-[color-mix(in_srgb,var(--surface)_45%,var(--paper))] py-2.5">
                <span>No.</span>
                <span>Jenis surat</span>
                <span>Pemohon</span>
                <span>TTD RT</span>
                <span>Aksi</span>
              </div>
              {list.data.data.map((l) => (
                <div
                  key={l.id}
                  className="grid min-w-[780px] grid-cols-[96px_minmax(0,1.2fr)_minmax(0,1fr)_140px_170px] items-center gap-3 border-b border-outline-variant/30 py-3 text-sm"
                >
                  <span className="font-mono text-xs text-muted">{l.code}</span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-semibold">{l.template.name}</span>
                    <span className="text-[12.5px] text-ink/60">
                      Diajukan {formatDate(l.createdAt)}
                      {l.number && <> · No. {l.number}</>}
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-semibold">{l.applicant.name}</span>
                    <span className="text-[12.5px] text-ink/60">
                      {l.rt.code} · <span className="font-mono">{l.applicant.nikMasked}</span>
                    </span>
                  </span>
                  <span className="text-[13px]">
                    {l.template.flow === "RW_ONLY" ? (
                      <span className="text-muted">Tidak perlu</span>
                    ) : l.rtSigned ? (
                      <span>
                        Sudah <span className="block text-[12px] text-muted">{l.rtSigned.by}</span>
                      </span>
                    ) : (
                      <span className={l.needsAction ? "font-semibold text-secondary" : "text-muted"}>Belum</span>
                    )}
                  </span>
                  <span>
                    {/* Tindakan hanya dari halaman tinjauan: tidak ada TTD langsung dari daftar. */}
                    {l.needsAction ? (
                      <span className="flex flex-col items-start gap-1">
                        <Button size="sm" onClick={() => navigate(`/surat/${l.id}`)}>
                          Tinjau
                        </Button>
                        {isRw && l.status === "WAIT_RW" && (
                          <span className={`text-[12px] ${l.rwChecked ? "text-ink" : "text-muted"}`}>
                            {l.rwChecked ? "✓ Sudah diperiksa" : "Belum diperiksa"}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="flex flex-col items-start gap-1">
                        <Badge tone={STATUS_TONE[l.status]}>{STATUS_LABEL[l.status]}</Badge>
                        <button type="button" onClick={() => navigate(`/surat/${l.id}`)} className="text-[12.5px] font-semibold text-ink underline">
                          Lihat detail
                        </button>
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
            <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.meta.total} onChange={setPage} />
          </>
        )}
      </PageBody>

      <ConfirmDialog
        open={bulkOpen}
        onClose={() => {
          setBulkOpen(false);
          setIncludeUnchecked(false);
        }}
        title="TTD massal?"
        confirmLabel={bulkItems.length ? `Tanda tangani ${bulkItems.length} surat` : "Tanda tangani"}
        onConfirm={signAll}
      >
        {!me.hasActiveSignature ? (
          <>Anda belum menyimpan tanda tangan. Simpan dulu di Setting → Tanda tangan.</>
        ) : bulk.isPending ? (
          <span className="text-muted">Memuat daftar surat…</span>
        ) : bulk.isError ? (
          <ErrorState error={bulk.error} onRetry={() => bulk.refetch()} />
        ) : bulkCandidates.length === 0 ? (
          <>Tidak ada surat yang siap ditandatangani.</>
        ) : (
          <div className="flex flex-col gap-3">
            <p>
              Hanya surat yang sudah diperiksa kelengkapannya yang ditandatangani secara default. Batch otomatis berulang (maks. 50 per
              permintaan) sampai antrean sesuai filter habis.
              {me.position === "SEKRETARIS" && (
                <>
                  {" "}
                  Anda mengesahkan <strong>atas nama Ketua RW</strong>.
                </>
              )}
            </p>
            {uncheckedCount > 0 && (
              <label className="flex items-start gap-2 text-[13px]">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={includeUnchecked}
                  onChange={(e) => setIncludeUnchecked(e.target.checked)}
                />
                <span>
                  Sertakan {uncheckedCount} surat yang <strong>belum diperiksa</strong> (risiko tinggi: pastikan sudah ditinjau).
                </span>
              </label>
            )}
            {bulkItems.length === 0 ? (
              <span className="text-muted">Tidak ada surat yang memenuhi filter. Centang opsi di atas atau periksa kelengkapan dulu.</span>
            ) : (
              <ul className="max-h-60 overflow-y-auto border-y border-line">
                {bulkItems.map((l) => (
                  <li key={l.id} className="flex items-baseline justify-between gap-3 border-b border-outline-variant/30 py-2 last:border-b-0">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{l.template.name}</span>
                      <span className="text-[12.5px] text-muted">
                        {l.applicant.name} · {l.rt.code}
                      </span>
                    </span>
                    <span className={`shrink-0 text-[12px] ${l.rwChecked ? "text-ink" : "text-secondary"}`}>
                      {l.rwChecked ? "✓ Diperiksa" : "Belum diperiksa"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {bulkTotalWaiting > 50 && (
              <span className="text-[12.5px] text-muted">
                Antrean total {bulkTotalWaiting}. Proses akan mengulang batch sampai habis (atau sampai tidak ada yang lolos filter).
              </span>
            )}
          </div>
        )}
      </ConfirmDialog>
    </>
  );
}
