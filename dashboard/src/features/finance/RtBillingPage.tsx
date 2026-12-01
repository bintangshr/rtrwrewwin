import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import { formatDateOnly, rupiah } from "@/lib/format";
import type { MyBills } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState, PageBody, PageHeader, SectionHeader, StatStrip } from "@/components/ui/Page";
import { DetailSkeleton, StatsSkeleton } from "@/components/ui/Skeleton";
import { ITEM_STATUS, SCHEDULE_LABEL } from "./labels";
import { DepositForm, DepositHistory } from "./RtBillsDialog";

const STATUS_TONE = { PAID: "done", PENDING: "warm", OVERDUE: "hot", UNPAID: "out", FUTURE: "out", NOT_BILLED: "out" } as const;

/** Pengurus RT (izin "Bayar tagihan RW"): tagihan dari RW, kirim pembayaran + bukti, riwayat & status verifikasi. */
export function RtBillingPage() {
  const me = useMe();
  const bills = useQuery({ queryKey: ["finance", "rt-bills"], queryFn: () => api<MyBills>("/finance/rt-bills") });
  const d = bills.data;
  const payTo = d?.payTo;

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Tagihan dari RW" }]} title={`Tagihan dari RW · ${me.rt?.code ?? "RT"}`} />
      <PageBody>
        {bills.isError && <ErrorState error={bills.error} onRetry={() => bills.refetch()} />}
        {d ? (
          <StatStrip
            stats={[
              {
                label: "Tunggakan",
                value: <span className="text-[26px]">{rupiah(d.totals.arrearsAmount)}</span>,
                accent: d.totals.arrearsAmount > 0,
                note: d.totals.arrearsCount ? `${d.totals.arrearsCount} tagihan lewat jatuh tempo` : "Tidak ada tunggakan",
              },
              { label: "Menunggu verifikasi RW", value: d.totals.pending, note: d.totals.pending ? "Pembayaran sedang dicek RW" : "–" },
              {
                label: "Rekening tujuan (kas RW)",
                value: <span className="font-mono text-[20px]">{payTo?.accountNumber ?? "–"}</span>,
                note: payTo?.bankName
                  ? `${payTo.bankName}${payTo.accountName ? ` a.n. ${payTo.accountName}` : ""}`
                  : "Belum diatur RW: bayar tunai ke bendahara RW",
              },
            ]}
          />
        ) : (
          !bills.isError && <StatsSkeleton label="Memuat tagihan…" />
        )}
        {payTo?.note && <div className="civic-callout text-sm">{payTo.note}</div>}

        {bills.isPending && <DetailSkeleton asideWidth="minmax(0,1fr)" label="Memuat tagihan…" />}
        {d && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-6">
              <section className="civic-card flex flex-col gap-0 p-0 md:p-0">
                <div className="border-b border-outline-variant px-4 pb-2 pt-4 md:px-5 md:pt-5">
                  <SectionHeader title="Tagihan" />
                </div>
                <div className="civic-table-wrap flex flex-col px-4 md:px-5">
                {d.dues.length === 0 && <EmptyState title="Belum ada tagihan">RW belum menetapkan iuran setoran untuk {d.rt.code}.</EmptyState>}
                {d.dues.map((x) => (
                  <div key={x.id} className="flex flex-col gap-1 border-b border-outline-variant/30 py-3 text-sm">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {x.name} <span className="font-normal text-muted">· {SCHEDULE_LABEL[x.schedule]}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-[12.5px] text-muted">{x.current.label}</span>
                        <Badge tone={STATUS_TONE[x.current.status]}>{ITEM_STATUS[x.current.status].label}</Badge>
                        <span className="font-mono text-[13px]">{rupiah(x.current.amount)}</span>
                      </span>
                    </span>
                    {x.description && <span className="text-[12.5px] text-muted">{x.description}</span>}
                    {x.current.households !== null && x.current.amount > 0 && (
                      <span className="text-[12.5px] text-muted">
                        {x.current.households} KK × {rupiah(x.current.perHousehold ?? 0)} per KK (jumlah KK aktif RT bulan ini)
                        {x.breakdown && x.breakdown.length > 1 && (
                          <> · {x.breakdown.filter((c) => c.amount > 0).map((c) => `${c.label} ${rupiah(c.amount)}`).join(" + ")}</>
                        )}
                      </span>
                    )}
                    {x.current.dueDate && x.current.status !== "PAID" && (
                      <span className="text-[12.5px] text-muted">Jatuh tempo {formatDateOnly(x.current.dueDate)}</span>
                    )}
                    {x.arrears.count > 0 && (
                      <span className="mt-1 flex justify-between gap-2 border border-secondary bg-secondary-fixed px-3 py-1.5 text-on-secondary-fixed">
                        <span>Menunggak · {x.arrears.label}</span>
                        <span className="font-mono">{rupiah(x.arrears.amount)}</span>
                      </span>
                    )}
                  </div>
                ))}
                </div>
              </section>
              <DepositHistory deposits={d.deposits} mode="rt" />
            </div>
            <aside className="sticky top-[118px] self-start">
              <DepositForm detail={d} mode="rt" />
              <p className="mt-2 text-[12.5px] text-muted">
                Pembayaran berstatus “Menunggu verifikasi” sampai dicek RW. Bila ditolak, alasannya tampil di riwayat dan tagihannya bisa dikirim ulang.
              </p>
            </aside>
          </div>
        )}
      </PageBody>
    </>
  );
}
