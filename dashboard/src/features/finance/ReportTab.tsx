import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Lock, Printer } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError, downloadFile } from "@/lib/api";
import { formatDateTime, rupiah } from "@/lib/format";
import type { FinanceMonth, FinanceReports, FinanceSummary, TransactionList } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState, SectionHeader } from "@/components/ui/Page";
import { RowsSkeleton, Skeleton, SkeletonRegion } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { nativeSelectClass } from "@/components/ui/Field";
import { monthShort, periodLabel } from "./labels";

export function ReportTab() {
  const summary = useQuery({ queryKey: ["finance", "summary"], queryFn: () => api<FinanceSummary>("/finance/summary") });
  const reports = useQuery({ queryKey: ["finance", "reports"], queryFn: () => api<FinanceReports>("/finance/reports") });

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {summary.data ? <CashflowChart data={summary.data.cashflow} /> : <ChartSkeleton />}
        {reports.data && <ExportBox months={reports.data.data} />}
      </div>

      <section className="flex flex-col gap-2">
        <SectionHeader title="Laporan bulanan" />
        <span className="text-[13px] text-muted">
          Tutup buku berurutan setelah bulan berakhir. Setelah ditutup, transaksi bulan itu terkunci; bulan terakhir yang ditutup bisa dibuka kembali bila
          perlu koreksi.
        </span>
        {reports.isPending && <RowsSkeleton columns="110px repeat(4,minmax(0,1fr)) 230px" minWidth={800} rows={4} label="Memuat laporan…" />}
        {reports.isError && <ErrorState error={reports.error} onRetry={() => reports.refetch()} />}
        {reports.data?.data.length === 0 && <EmptyState title="Belum ada pembukuan">Atur awal pembukuan kas di Pengaturan.</EmptyState>}
        {!!reports.data?.data.length && (
          <div className="flex flex-col overflow-x-auto">
            <div className="eyebrow grid min-w-[800px] grid-cols-[110px_repeat(4,minmax(0,1fr))_230px] gap-3 border-b border-outline-variant py-2">
              <span>Bulan</span>
              <span>Saldo awal</span>
              <span>Pemasukan</span>
              <span>Pengeluaran</span>
              <span>Saldo akhir</span>
              <span>Status</span>
            </div>
            {reports.data.data.map((m) => (
              <MonthRow key={m.period} month={m} current={reports.data.meta.current} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MonthRow({ month: m, current }: { month: FinanceMonth; current: string }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<"close" | "reopen" | null>(null);
  const act = async (action: "close" | "reopen") => {
    try {
      await api(`/finance/reports/${m.period}/${action}`, { method: "POST" });
      toast.success(action === "close" ? `Buku ${periodLabel(m.period)} ditutup.` : `Buku ${periodLabel(m.period)} dibuka kembali.`);
      qc.invalidateQueries({ queryKey: ["finance"] });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Aksi gagal.");
    }
    setDialog(null);
  };
  return (
    <div className="grid min-w-[800px] grid-cols-[110px_repeat(4,minmax(0,1fr))_230px] items-center gap-3 border-b border-outline-variant/30 py-2.5 text-sm">
      <span className="font-semibold">{periodLabel(m.period)}</span>
      <span className="font-mono text-[13px]">{rupiah(m.opening)}</span>
      <span className="font-mono text-[13px]">{rupiah(m.income)}</span>
      <span className="font-mono text-[13px] text-secondary">{rupiah(m.expense)}</span>
      <span className="font-mono text-[13px] font-semibold">{rupiah(m.closing)}</span>
      <span className="flex items-center gap-2">
        {m.closed ? (
          <span title={`Ditutup ${formatDateTime(m.closed.at)} oleh ${m.closed.by}`} className="flex items-center gap-1">
            <Badge tone="done">
              <Lock className="mr-1 inline size-3" />
              Ditutup
            </Badge>
          </span>
        ) : (
          <Badge tone="warm">{m.period === current ? "Berjalan" : "Terbuka"}</Badge>
        )}
        {m.canClose && (
          <Button size="sm" variant="outline" onClick={() => setDialog("close")}>
            Tutup buku
          </Button>
        )}
        {m.canReopen && (
          <Button size="sm" variant="ghost" onClick={() => setDialog("reopen")}>
            Buka kembali
          </Button>
        )}
      </span>
      <ConfirmDialog
        open={dialog !== null}
        title={dialog === "close" ? `Tutup buku ${periodLabel(m.period)}?` : `Buka kembali ${periodLabel(m.period)}?`}
        confirmLabel={dialog === "close" ? "Tutup buku" : "Buka kembali"}
        danger={dialog === "reopen"}
        onClose={() => setDialog(null)}
        onConfirm={() => act(dialog!)}
      >
        {dialog === "close" ? (
          <>
            Saldo akhir <strong>{rupiah(m.closing)}</strong> dibekukan dan transaksi {periodLabel(m.period)} tidak bisa diubah lagi.
          </>
        ) : (
          <>Transaksi {periodLabel(m.period)} bisa diubah lagi. Tutup kembali setelah koreksi selesai.</>
        )}
      </ConfirmDialog>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <SkeletonRegion label="Memuat grafik arus kas…" className="flex flex-col gap-3">
      <Skeleton className="h-6 w-44" />
      <div className="flex h-[180px] items-end gap-4 border-b border-outline-variant">
        {[55, 80, 35, 65, 45, 90].map((h, i) => (
          <div key={i} className="flex h-full flex-1 items-end justify-center gap-1">
            <Skeleton className="w-1/3" style={{ height: `${h}%` }} />
            <Skeleton className="w-1/3" style={{ height: `${h / 2}%` }} />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

function CashflowChart({ data }: { data: FinanceSummary["cashflow"] }) {
  const max = Math.max(1, ...data.flatMap((c) => [c.income, c.expense]));
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader
        title="Arus kas 6 bulan"
        action={
          <span className="flex gap-3 text-[12px] text-muted">
            <span className="flex items-center gap-1">
              <span className="size-2.5 bg-ink" /> Masuk
            </span>
            <span className="flex items-center gap-1">
              <span className="size-2.5 bg-secondary" /> Keluar
            </span>
          </span>
        }
      />
      <div className="flex h-[180px] items-end gap-4 border-b border-outline-variant" role="img" aria-label="Grafik arus kas enam bulan">
        {data.map((c) => (
          <div key={c.period} className="flex h-full flex-1 items-end justify-center gap-1">
            <div className="w-1/3 bg-ink" style={{ height: `${(c.income / max) * 100}%` }} title={`Masuk ${periodLabel(c.period)}: ${rupiah(c.income)}`} />
            <div
              className="w-1/3 bg-secondary"
              style={{ height: `${(c.expense / max) * 100}%` }}
              title={`Keluar ${periodLabel(c.period)}: ${rupiah(c.expense)}`}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-4 text-center text-[12px] text-muted">
        {data.map((c) => (
          <span key={c.period} className="flex-1">
            {monthShort(c.period)}
          </span>
        ))}
      </div>
    </section>
  );
}

/** Export Excel (dari server) dan cetak / simpan PDF (dari browser). */
function ExportBox({ months }: { months: FinanceMonth[] }) {
  const me = useMe();
  const toast = useToast();
  const periods = months.map((m) => m.period).sort();
  const [from, setFrom] = useState(periods[Math.max(0, periods.length - 3)] ?? "");
  const [to, setTo] = useState(periods[periods.length - 1] ?? "");
  const [busy, setBusy] = useState<"xlsx" | "print" | null>(null);
  if (!periods.length) return null;
  const valid = from <= to;

  const exportXlsx = async () => {
    setBusy("xlsx");
    try {
      await downloadFile(`/finance/reports/export?from=${from}&to=${to}`, `Laporan Keuangan ${from} sd ${to}.xlsx`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal membuat file Excel.");
    } finally {
      setBusy(null);
    }
  };

  const print = async () => {
    setBusy("print");
    // Buka jendela lebih dulu (masih dalam klik pengguna) agar tidak diblokir browser.
    const win = window.open("", "_blank");
    try {
      const rows = months.filter((m) => m.period >= from && m.period <= to).sort((a, b) => a.period.localeCompare(b.period));
      const tx: TransactionList["data"] = [];
      for (const m of rows) {
        // Ambil semua halaman transaksi bulan ini (maks. 100 per permintaan), urut dari tanggal terlama.
        const month: TransactionList["data"] = [];
        for (let page = 1; ; page++) {
          const r = await api<TransactionList>("/finance/transactions", { query: { period: m.period, page, pageSize: 100 } });
          month.push(...r.data);
          if (page * 100 >= r.meta.total) break;
        }
        tx.push(...month.reverse());
      }
      if (win) {
        win.document.write(printHtml(`Kas ${me.rw?.name ?? "RW"}`, from, to, rows, tx));
        win.document.close();
        win.focus();
        win.print();
      }
    } catch (e) {
      win?.close();
      toast.error(e instanceof ApiError ? e.message : "Gagal menyiapkan laporan.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="civic-card gap-3 self-start p-4 md:p-5">
      <h3 className="m-0 border-b border-outline-variant pb-2 text-lg">Export laporan</h3>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <select aria-label="Dari bulan" value={from} onChange={(e) => setFrom(e.target.value)} className={nativeSelectClass}>
          {periods.map((p) => (
            <option key={p} value={p}>
              {periodLabel(p)}
            </option>
          ))}
        </select>
        s.d.
        <select aria-label="Sampai bulan" value={to} onChange={(e) => setTo(e.target.value)} className={nativeSelectClass}>
          {periods.map((p) => (
            <option key={p} value={p}>
              {periodLabel(p)}
            </option>
          ))}
        </select>
      </div>
      {!valid && <span className="text-[12.5px] text-secondary">Bulan awal harus sebelum bulan akhir.</span>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!valid} loading={busy === "xlsx"} onClick={exportXlsx}>
          <Download className="size-4" /> Excel
        </Button>
        <Button size="sm" variant="outline" disabled={!valid} loading={busy === "print"} onClick={print}>
          <Printer className="size-4" /> Cetak / PDF
        </Button>
      </div>
      <span className="text-[12px] text-muted">Untuk PDF, pilih “Simpan sebagai PDF” di jendela cetak.</span>
    </section>
  );
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function printHtml(org: string, from: string, to: string, months: FinanceMonth[], tx: TransactionList["data"]) {
  const title = `Laporan Keuangan ${org} · ${periodLabel(from)} – ${periodLabel(to)}`;
  const monthRows = months
    .map(
      (m) =>
        `<tr><td>${periodLabel(m.period)}</td><td>${rupiah(m.opening)}</td><td>${rupiah(m.income)}</td><td>${rupiah(m.expense)}</td><td><b>${rupiah(m.closing)}</b></td><td>${m.closed ? "Ditutup" : "Terbuka"}</td></tr>`,
    )
    .join("");
  const txRows = tx
    .map(
      (t) =>
        `<tr><td>${t.date.split("-").reverse().join("/")}</td><td>${esc(t.description)}</td><td>${t.type === "IN" ? rupiah(t.amount) : ""}</td><td>${t.type === "OUT" ? rupiah(t.amount) : ""}</td><td>${esc(t.createdBy)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font:12px/1.4 system-ui,sans-serif;color:#111;margin:24px}h1{font-size:16px;margin:0 0 4px}h2{font-size:13px;margin:20px 0 6px}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 6px;text-align:left}td:nth-child(n+2):not(:nth-child(2)){white-space:nowrap}
th{background:#eee}.meta{color:#555;margin-bottom:12px}.sign{margin-top:40px;display:flex;justify-content:space-between}.sign div{width:40%;text-align:center}
</style></head><body><h1>${esc(title)}</h1><div class="meta">Dicetak ${esc(formatDateTime(new Date().toISOString()))}</div>
<h2>Ringkasan bulanan</h2><table><thead><tr><th>Bulan</th><th>Saldo awal</th><th>Pemasukan</th><th>Pengeluaran</th><th>Saldo akhir</th><th>Status</th></tr></thead><tbody>${monthRows}</tbody></table>
<h2>Rincian transaksi</h2><table><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Masuk</th><th>Keluar</th><th>Dicatat oleh</th></tr></thead><tbody>${txRows || '<tr><td colspan="5">Tidak ada transaksi.</td></tr>'}</tbody></table>
<div class="sign"><div>Bendahara<br><br><br><br>(..............................)</div><div>Ketua ${esc(org.split(" ").slice(0, 2).join(" "))}<br><br><br><br>(..............................)</div></div>
</body></html>`;
}
