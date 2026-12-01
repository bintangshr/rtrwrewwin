import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDateOnly, rupiah } from "@/lib/format";
import type { Deposit, DueBasis, DueDetail, DueRate, DueList, DueStatusResponse, Paginated } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Field";
import { EmptyState, ErrorState, Pagination, SectionHeader, StatStrip } from "@/components/ui/Page";
import { CardsSkeleton, RowsSkeleton, StatsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { DueFormDialog, RateDialog, useRts } from "./DueFormDialog";
import { monthName, periodLabel, SCHEDULE_LABEL } from "./labels";
import { DepositHistory, RtBillsDialog } from "./RtBillsDialog";
import { ItemBoxes, ItemBoxLabels, ItemLegend } from "./shared";

const STATUS_BADGE = {
  ACTIVE: { label: "Aktif", tone: "done" },
  ENDED: { label: "Berhenti", tone: "out" },
  UPCOMING: { label: "Akan datang", tone: "warm" },
} as const;

const HISTORY_PAGE = 20;

function scheduleDetail(due: DueList["data"][number] | DueDetail) {
  if (due.schedule === "ONCE") return due.dueDate ? `batas bayar ${formatDateOnly(due.dueDate)}` : "tanpa batas waktu";
  const dueText = due.schedule === "YEARLY" ? `jatuh tempo ${due.dueDay ?? ""} ${monthName(due.dueMonth ?? 1)}` : `jatuh tempo tgl ${due.dueDay ?? "–"}`;
  return [`mulai ${periodLabel(due.startPeriod)}`, due.endPeriod && `berhenti setelah ${periodLabel(due.endPeriod)}`, dueText].filter(Boolean).join(" · ");
}

/** Rincian nominal satu periode: "Keamanan Rp 20.000 · Kebersihan Rp 10.000" atau "RT 01 Rp 150.000 · …". */
const rateText = (r: DueRate) =>
  r.components.length
    ? r.components
        .map((c) => `${c.label} ${rupiah(c.amount)}${c.rtAmounts?.length ? ` (${c.rtAmounts.map((a) => `${a.rt} ${rupiah(a.amount)}`).join(", ")})` : ""}`)
        .join(" · ")
    : r.amounts.map((a) => `${a.rt} ${rupiah(a.amount)}`).join(" · ");

/** Nominal per KK: "Rp 35.000" atau rentang "Rp 30.000–Rp 40.000" bila berbeda per RT. */
const perHouseholdText = (r: DueRate) => {
  if (!r.perRt.length) return rupiah(r.perHousehold ?? 0);
  const values = r.perRt.map((x) => x.perHousehold);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  return min === max ? rupiah(min) : `${rupiah(min)}–${rupiah(max)}`;
};

/** Ringkas nominal berlaku: "Rp 35.000 per KK (3 item)", "8 RT · Rp 100.000 per RT", atau "5 RT · total Rp 450.000". */
function amountSummary(due: { basis: DueBasis; currentRate: DueDetail["currentRate"] }) {
  if (due.basis === "PER_HOUSEHOLD") {
    const r = due.currentRate;
    if (!r || !(r.perHousehold || r.perRt.some((x) => x.perHousehold))) return "–";
    return `${perHouseholdText(r)} per KK (${r.components.length} item${r.perRt.length ? ", beda per RT" : ""}) × jumlah KK tiap RT`;
  }
  const amounts = due.currentRate?.amounts ?? [];
  if (!amounts.length) return "–";
  const same = amounts.every((a) => a.amount === amounts[0].amount);
  return same
    ? `${amounts.length} RT · ${rupiah(amounts[0].amount)} per RT`
    : `${amounts.length} RT · total ${rupiah(due.currentRate!.total ?? 0)} per periode`;
}

/** Setoran RT ke RW: daftar iuran setoran, catat setoran per RT, riwayat setoran. */
export function DuesTab() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [rtOpen, setRtOpen] = useState<string | null>(null);
  const rts = useRts();
  const list = useQuery({ queryKey: ["finance", "dues"], queryFn: () => api<DueList>("/finance/dues") });
  if (openId) return <DueDetailView id={openId} onBack={() => setOpenId(null)} />;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-outline-variant pb-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="m-0 text-[23px]">Iuran setoran RT</h2>
          <span className="text-[13px] text-muted">Iuran yang disetor setiap RT ke kas RW, per KK atau per RT.</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select aria-label="Catat setoran untuk RT" value="" onChange={(e) => e.target.value && setRtOpen(e.target.value)} className="w-52">
            <option value="">Catat setoran RT…</option>
            {(rts.data?.data ?? []).map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.code}
                {rt.name ? ` · ${rt.name}` : ""}
              </option>
            ))}
          </Select>
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" /> Buat iuran
          </Button>
        </div>
      </div>
      {list.isPending && <CardsSkeleton count={3} className="grid-cols-1 md:grid-cols-2 xl:grid-cols-3" cardClassName="h-44" label="Memuat iuran setoran…" />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.data?.data.length === 0 && (
        <EmptyState title="Belum ada iuran setoran">
          Klik “Buat iuran” untuk menetapkan setoran RT ke RW, mis. setoran bulanan dengan rincian item per KK (nominal bisa berbeda per RT).
        </EmptyState>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.data?.data.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setOpenId(f.id)}
            className="civic-card flex flex-col gap-3 p-4 text-left transition-colors hover:bg-surface-container-low md:p-5"
          >
            <span className="flex items-start justify-between gap-2">
              <span className="flex flex-col gap-0.5">
                <span className="text-lg font-semibold">{f.name}</span>
                <span className="text-[12.5px] text-muted">
                  {SCHEDULE_LABEL[f.schedule]} · {scheduleDetail(f)}
                </span>
              </span>
              <Badge tone={STATUS_BADGE[f.status].tone}>{STATUS_BADGE[f.status].label}</Badge>
            </span>
            <span className="flex flex-col border-y border-line py-2 text-sm">
              {amountSummary(f)}
              {f.basis === "PER_HOUSEHOLD" && (
                <span className="text-[12.5px] text-muted">
                  Tagihan {f.schedule === "MONTHLY" ? periodLabel(f.summary.period) : f.summary.period} semua RT:{" "}
                  <strong className="font-mono text-ink">{rupiah(f.summary.billedAmount)}</strong>
                </span>
              )}
            </span>
            <span className="grid grid-cols-3 gap-2 text-[12.5px]">
              <span className="flex flex-col">
                <span className="text-muted">
                  {f.schedule === "ONCE" ? "Sudah setor" : `Lunas ${f.schedule === "MONTHLY" ? periodLabel(f.summary.period) : f.summary.period}`}
                </span>
                <span className="text-base font-semibold">
                  {f.summary.paid}/{f.summary.billed}
                </span>
              </span>
              <span className="flex flex-col">
                <span className="text-muted">Menunggak</span>
                <span className={`text-base font-semibold ${f.summary.inArrears ? "text-secondary" : ""}`}>{f.summary.inArrears} RT</span>
              </span>
              <span className="flex flex-col">
                <span className="text-muted">Terkumpul</span>
                <span className="font-mono text-[13px] font-semibold">{rupiah(f.summary.collected)}</span>
              </span>
            </span>
          </button>
        ))}
      </div>
      <RecentDeposits />
      <DueFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(due) => {
          setCreating(false);
          setOpenId(due.id);
        }}
      />
      {rtOpen && <RtBillsDialog rtId={rtOpen} onClose={() => setRtOpen(null)} />}
    </section>
  );
}

function RecentDeposits() {
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["finance", "deposits", page],
    queryFn: () => api<Paginated<Deposit>>("/finance/deposits", { query: { page, pageSize: HISTORY_PAGE } }),
    placeholderData: keepPreviousData,
  });
  if (list.isPending) return <RowsSkeleton rows={4} label="Memuat riwayat setoran…" />;
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  return (
    <div className="flex flex-col gap-2 pt-2">
      <DepositHistory deposits={list.data.data} showRt />
      {list.data.meta.total > HISTORY_PAGE && <Pagination page={page} pageSize={HISTORY_PAGE} total={list.data.meta.total} onChange={setPage} />}
    </div>
  );
}

// ───────────── Detail iuran ─────────────

function DueDetailView({ id, onBack }: { id: string; onBack: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: ["finance", "due", id], queryFn: () => api<DueDetail>(`/finance/dues/${id}`) });
  /** Tahun tabel status (null = tahun berjalan). */
  const [year, setYear] = useState<number | null>(null);
  const status = useQuery({
    queryKey: ["finance", "due", id, "status", year],
    queryFn: () => api<DueStatusResponse>(`/finance/dues/${id}/status${year ? `?year=${year}` : ""}`),
    placeholderData: keepPreviousData,
  });
  const [dialog, setDialog] = useState<"edit" | "rate" | "delete" | null>(null);
  const [rtOpen, setRtOpen] = useState<string | null>(null);
  const f = detail.data;
  const meta = status.data?.meta;
  const rows = status.data?.data ?? [];

  return (
    <section className="flex flex-col gap-5">
      <button type="button" onClick={onBack} className="flex items-center gap-1.5 self-start text-[13px] font-semibold hover:underline">
        <ArrowLeft className="size-4" /> Semua iuran setoran
      </button>
      {detail.isPending && <StatsSkeleton label="Memuat iuran…" />}
      {detail.isError && <ErrorState error={detail.error} onRetry={() => detail.refetch()} />}
      {f && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant pb-3">
            <div className="flex flex-col gap-1">
              <h2 className="m-0 flex items-center gap-2 text-[26px]">
                {f.name} <Badge tone={STATUS_BADGE[f.status].tone}>{STATUS_BADGE[f.status].label}</Badge>
              </h2>
              <span className="text-[13px] text-muted">
                {SCHEDULE_LABEL[f.schedule]} · {scheduleDetail(f)}
              </span>
              <span className="text-sm">{amountSummary(f)}</span>
              {f.description && <span className="text-[13px]">{f.description}</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setDialog("edit")}>
                Ubah
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDialog("rate")}>
                Nominal baru
              </Button>
              {f.canDelete && (
                <Button size="sm" variant="danger" onClick={() => setDialog("delete")}>
                  Hapus
                </Button>
              )}
            </div>
          </div>

          <div className="civic-table-wrap flex flex-col overflow-x-auto px-4">
            <SectionHeader title={f.rates.length > 1 ? "Riwayat nominal" : f.basis === "PER_HOUSEHOLD" ? "Nominal per KK" : "Nominal per RT"} />
            {f.rates.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-2 border-b border-outline-variant/30 py-2 text-sm">
                <span>
                  Mulai <strong>{periodLabel(r.effectiveFrom)}</strong> · {rateText(r)}
                  {r.perHousehold !== null && <strong className="font-mono"> = {perHouseholdText(r)} per KK</strong>}
                  {r.perRt.length > 0 && (
                    <span className="block text-[12.5px] text-muted">Per KK tiap RT: {r.perRt.map((x) => `${x.rt} ${rupiah(x.perHousehold)}`).join(" · ")}</span>
                  )}
                </span>
                {r.canDelete && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await api(`/finance/dues/${f.id}/rates/${r.id}`, { method: "DELETE" });
                        toast.success("Nominal yang belum berlaku dihapus.");
                        qc.invalidateQueries({ queryKey: ["finance"] });
                      } catch (e) {
                        toast.error(e instanceof ApiError ? e.message : "Gagal menghapus.");
                      }
                    }}
                  >
                    Hapus
                  </Button>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {meta && (
        <StatStrip
          stats={[
            { label: "RT tidak menunggak", value: meta.summary.paidUp, note: `dari ${meta.summary.rts} RT` },
            { label: "RT menunggak", value: meta.summary.inArrears, accent: meta.summary.inArrears > 0 },
            { label: "Total tunggakan", value: <span className="text-[26px]">{rupiah(meta.summary.arrearsAmount)}</span> },
          ]}
        />
      )}

      {status.isPending && <RowsSkeleton columns="minmax(0,1fr) 220px 130px 130px" minWidth={680} rows={6} label="Memuat status setoran…" />}
      {status.isError && <ErrorState error={status.error} onRetry={() => status.refetch()} />}
      {status.data && !status.isPlaceholderData && rows.length === 0 && <EmptyState title="Tidak ada RT yang ditagih">Isi nominal untuk RT lewat “Nominal baru”.</EmptyState>}
      {rows.length > 0 && (
        <div className="civic-table-wrap flex flex-col overflow-x-auto px-4">
          {meta && f && f.schedule !== "ONCE" && (
            <div className="flex items-center gap-1 pb-2">
              <Button size="sm" variant="ghost" aria-label="Tahun sebelumnya" disabled={meta.year <= meta.firstYear} onClick={() => setYear(meta.year - 1)}>
                <ChevronLeft className="size-4" />
              </Button>
              <h3 className="m-0 min-w-[70px] text-center text-xl">{meta.year}</h3>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Tahun berikutnya"
                disabled={meta.year >= Number(meta.current.slice(0, 4)) + 1}
                onClick={() => setYear(meta.year + 1)}
              >
                <ChevronRight className="size-4" />
              </Button>
              <span className="ml-2 text-[12.5px] text-muted">Ringkasan tunggakan di atas menghitung semua tahun.</span>
            </div>
          )}
          <div className="eyebrow grid min-w-[680px] grid-cols-[minmax(0,1fr)_220px_130px_130px] items-end gap-3 border-b border-outline-variant py-2">
            <span>RT</span>
            <ItemBoxLabels items={rows[0].items} />
            <span>Total dibayar</span>
            <span />
          </div>
          {rows.map((r) => (
            <div
              key={r.rtId}
              className="grid min-w-[680px] grid-cols-[minmax(0,1fr)_220px_130px_130px] items-center gap-3 border-b border-outline-variant/30 py-2.5 text-sm"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <button type="button" onClick={() => setRtOpen(r.rtId)} className="flex min-w-0 flex-col gap-0.5 text-left hover:underline">
                  <span className="truncate font-semibold">
                    {r.rt}
                    {r.name ? ` · ${r.name}` : ""}
                  </span>
                  <span className="text-[12.5px] text-ink/60">
                    {r.amount
                      ? r.households !== null
                        ? `${r.households} KK × ${rupiah(r.perHousehold ?? 0)} = ${rupiah(r.amount)}`
                        : `${rupiah(r.amount)} per periode`
                      : r.households === 0
                        ? "Belum ada KK terdaftar"
                        : "Tidak ditagih periode ini"}
                  </span>
                </button>
                {/* Tunggakan di tahun lain: klik untuk membuka tahun tersebut. */}
                {r.otherArrears.count > 0 && (
                  <button
                    type="button"
                    onClick={() => setYear(r.otherArrears.years[0])}
                    title={r.otherArrears.label}
                    className="self-start text-left text-[12.5px] font-semibold text-secondary hover:underline"
                  >
                    Tunggakan {r.otherArrears.years.join(", ")}: {r.otherArrears.count} {f?.schedule === "YEARLY" ? "tahun" : "bulan"} ·{" "}
                    {rupiah(r.otherArrears.amount)} →
                  </button>
                )}
              </div>
              <ItemBoxes items={r.items} />
              <span className="font-mono text-[13px]">{r.paidTotal ? rupiah(r.paidTotal) : "–"}</span>
              <Button size="sm" variant="outline" onClick={() => setRtOpen(r.rtId)}>
                Catat setoran
              </Button>
            </div>
          ))}
          <ItemLegend statuses={["PAID", "PENDING", "OVERDUE", "UNPAID", "FUTURE", "NOT_BILLED"]} />
        </div>
      )}

      {f && (
        <>
          <DueFormDialog open={dialog === "edit"} due={f} onClose={() => setDialog(null)} onSaved={() => setDialog(null)} />
          <RateDialog open={dialog === "rate"} due={f} onClose={() => setDialog(null)} />
          <ConfirmDialog
            open={dialog === "delete"}
            title={`Hapus iuran ${f.name}?`}
            confirmLabel="Hapus iuran"
            danger
            onClose={() => setDialog(null)}
            onConfirm={async () => {
              try {
                await api(`/finance/dues/${f.id}`, { method: "DELETE" });
                toast.success("Iuran dihapus.");
                await qc.invalidateQueries({ queryKey: ["finance"] });
                onBack();
              } catch (e) {
                toast.error(e instanceof ApiError ? e.message : "Gagal menghapus.");
                setDialog(null);
              }
            }}
          >
            Iuran ini belum pernah disetor, jadi bisa dihapus. Iuran yang sudah ada setorannya dihentikan lewat “Ubah” → berhenti ditagih.
          </ConfirmDialog>
        </>
      )}
      {rtOpen && <RtBillsDialog rtId={rtOpen} dueId={id} onClose={() => setRtOpen(null)} />}
    </section>
  );
}
