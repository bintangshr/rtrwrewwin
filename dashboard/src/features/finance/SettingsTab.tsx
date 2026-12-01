import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { FinanceSettings } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { ErrorState } from "@/components/ui/Page";
import { FormSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { periodLabel } from "./labels";
import { MoneyInput } from "./shared";

/** Pengaturan kas RW: awal pembukuan, saldo awal, dan rekening tujuan setoran RT. */
export function SettingsTab() {
  const settings = useQuery({ queryKey: ["finance", "settings"], queryFn: () => api<FinanceSettings>("/finance/settings") });
  if (settings.isPending)
    return (
      <div className="civic-card max-w-2xl p-5 md:p-6">
        <FormSkeleton fields={6} columns={2} label="Memuat pengaturan kas…" />
      </div>
    );
  if (settings.isError) return <ErrorState error={settings.error} onRetry={() => settings.refetch()} />;
  return <GeneralForm settings={settings.data} />;
}

function GeneralForm({ settings: s }: { settings: FinanceSettings }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [billingStart, setBillingStart] = useState(s.billingStart);
  const [opening, setOpening] = useState<number | null>(s.openingBalance);
  const [bankName, setBankName] = useState(s.bankName ?? "");
  const [accountNumber, setAccountNumber] = useState(s.accountNumber ?? "");
  const [accountName, setAccountName] = useState(s.accountName ?? "");
  const [paymentNote, setPaymentNote] = useState(s.paymentNote ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setBillingStart(s.billingStart);
    setOpening(s.openingBalance);
  }, [s.billingStart, s.openingBalance]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/finance/settings", {
        method: "PUT",
        body: {
          ...(s.canEditStart && { billingStart, openingBalance: opening ?? 0 }),
          bankName: bankName.trim(),
          accountNumber: accountNumber.trim(),
          accountName: accountName.trim(),
          paymentNote: paymentNote.trim(),
        },
      });
      toast.success("Pengaturan kas disimpan.");
      qc.invalidateQueries({ queryKey: ["finance"] });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="civic-card flex max-w-2xl flex-col gap-4 p-5 md:p-6">
      <h2 className="m-0 border-b border-outline-variant pb-2 text-[23px]">Kas RW</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Awal pembukuan kas" hint="Bulan pertama yang dicatat di laporan kas.">
          {(p) => <Input {...p} type="month" value={billingStart} disabled={!s.canEditStart} onChange={(e) => setBillingStart(e.target.value)} />}
        </Field>
        <Field label="Saldo awal kas" hint={`Saldo kas per awal ${periodLabel(billingStart)}.`}>
          {(p) => <MoneyInput {...p} value={opening} disabled={!s.canEditStart} onChange={setOpening} />}
        </Field>
      </div>
      {!s.canEditStart && (
        <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
          <Lock className="size-3.5" /> Awal pembukuan & saldo awal terkunci karena sudah ada bulan yang ditutup.
        </span>
      )}

      <h3 className="m-0 mt-2 border-b border-line pb-1 text-lg">Rekening tujuan setoran RT</h3>
      <span className="-mt-2 text-[12.5px] text-muted">Ditampilkan di menu Tagihan dari RW milik pengurus RT.</span>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Bank / dompet digital">
          {(p) => <Input {...p} value={bankName} maxLength={60} onChange={(e) => setBankName(e.target.value)} placeholder="BRI" />}
        </Field>
        <Field label="No. rekening">
          {(p) => (
            <Input
              {...p}
              value={accountNumber}
              maxLength={30}
              inputMode="numeric"
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="0123 4567 8901"
            />
          )}
        </Field>
      </div>
      <Field label="Atas nama">
        {(p) => <Input {...p} value={accountName} maxLength={100} onChange={(e) => setAccountName(e.target.value)} placeholder="Kas RW 08" />}
      </Field>
      <Field label="Catatan pembayaran">
        {(p) => (
          <Textarea
            {...p}
            value={paymentNote}
            maxLength={500}
            onChange={(e) => setPaymentNote(e.target.value)}
            placeholder="Cantumkan kode RT di berita transfer."
          />
        )}
      </Field>
      <Button type="submit" loading={busy} className="self-start">
        Simpan pengaturan
      </Button>
    </form>
  );
}
