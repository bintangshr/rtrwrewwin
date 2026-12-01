import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { FinanceSummary } from "@/lib/types";
import { ErrorState, PageBody, PageHeader, Segmented, StatStrip } from "@/components/ui/Page";
import { RowsSkeleton, StatsSkeleton } from "@/components/ui/Skeleton";
import { periodLabel } from "./labels";

const VerifyTab = lazy(() => import("./VerifyTab").then((m) => ({ default: m.VerifyTab })));
const RtBillingPage = lazy(() => import("./RtBillingPage").then((m) => ({ default: m.RtBillingPage })));
const DuesTab = lazy(() => import("./DuesTab").then((m) => ({ default: m.DuesTab })));
const CashTab = lazy(() => import("./CashTab").then((m) => ({ default: m.CashTab })));
const ReportTab = lazy(() => import("./ReportTab").then((m) => ({ default: m.ReportTab })));
const SettingsTab = lazy(() => import("./SettingsTab").then((m) => ({ default: m.SettingsTab })));

type Tab = "setoran" | "verifikasi" | "kas" | "laporan" | "pengaturan";
const TABS: Tab[] = ["setoran", "verifikasi", "kas", "laporan", "pengaturan"];

/** Nilai rupiah di StatStrip memakai huruf lebih kecil agar muat. */
const money = (n: number) => <span className="text-[26px]">{rupiah(n)}</span>;

/** Keuangan: Admin RW mengelola setoran RT & kas RW; pengurus RT melihat tagihan dari RW & mengirim bukti. */
export function FinancePage() {
  const me = useMe();
  if (me.role !== "RW_ADMIN")
    return (
      <Suspense fallback={<RowsSkeleton rows={6} />}>
        <RtBillingPage />
      </Suspense>
    );
  return <RwFinance />;
}

/** Keuangan RW: setoran RT ke RW (tagihan & verifikasi), kas RW, laporan, pengaturan. */
function RwFinance() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get("tab") as Tab) ? params.get("tab") : "setoran") as Tab;
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });

  const summary = useQuery({ queryKey: ["finance", "summary"], queryFn: () => api<FinanceSummary>("/finance/summary") });
  const s = summary.data;
  const pending = s?.deposits.pendingVerification ?? 0;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Beranda", to: "/" }, { label: "Keuangan" }]}
        title="Rekap Billing & Kas RW"
      />
      <PageBody>
        {summary.isError && <ErrorState error={summary.error} onRetry={() => summary.refetch()} />}
        {s ? (
          <StatStrip
            stats={[
              {
                label: "Saldo kas RW",
                value: money(s.balance),
                note: s.lastClosed ? `Tutup buku s.d. ${periodLabel(s.lastClosed)}` : "Belum ada tutup buku",
                onClick: () => setTab("kas"),
              },
              { label: `Masuk ${periodLabel(s.thisMonth.period)}`, value: money(s.thisMonth.income), note: `Keluar ${rupiah(s.thisMonth.expense)}` },
              { label: "Iuran setoran", value: s.deposits.dues, note: `${s.deposits.rts} RT`, onClick: () => setTab("setoran") },
              {
                label: "Tunggakan setoran",
                value: money(s.deposits.arrearsAmount),
                accent: s.deposits.inArrears > 0,
                note: `${s.deposits.inArrears ? `${s.deposits.inArrears} RT menunggak` : "Semua RT lancar"}${pending ? ` · ${pending} menunggu verifikasi` : ""}`,
                onClick: () => setTab(pending ? "verifikasi" : "setoran"),
              },
            ]}
          />
        ) : (
          !summary.isError && <StatsSkeleton label="Memuat ringkasan keuangan…" />
        )}

        <Segmented
          label="Bagian keuangan"
          value={tab}
          onChange={setTab}
          options={[
            { value: "setoran", label: "Setoran RT" },
            { value: "verifikasi", label: `Verifikasi${pending ? ` · ${pending}` : ""}` },
            { value: "kas", label: "Kas & transaksi" },
            { value: "laporan", label: "Laporan" },
            { value: "pengaturan", label: "Pengaturan" },
          ]}
        />

        <Suspense fallback={<RowsSkeleton rows={6} />}>
          {tab === "setoran" && <DuesTab />}
          {tab === "verifikasi" && <VerifyTab />}
          {tab === "kas" && <CashTab />}
          {tab === "laporan" && <ReportTab />}
          {tab === "pengaturan" && <SettingsTab />}
        </Suspense>
      </PageBody>
    </>
  );
}
