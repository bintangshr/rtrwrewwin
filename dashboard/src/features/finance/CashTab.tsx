import { useEffect, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Lock, Paperclip, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateOnly, rupiah } from "@/lib/format";
import type { CashTransaction, TransactionList } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input } from "@/components/ui/Field";
import { ActionMenu } from "@/components/ui/Menu";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, Pagination, Segmented } from "@/components/ui/Page";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { addMonths, periodLabel, todayYmd } from "./labels";
import { MoneyInput, openProof } from "./shared";

const PAGE_SIZE = 30;
const MAX_PROOF = 5 * 1024 * 1024;

export function CashTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const current = todayYmd().slice(0, 7);
  const [period, setPeriod] = useState(current);
  const [type, setType] = useState<"all" | "IN" | "OUT">("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CashTransaction | "new" | null>(null);
  const [deleting, setDeleting] = useState<CashTransaction | null>(null);
  useEffect(() => setPage(1), [period, type]);

  const list = useQuery({
    queryKey: ["finance", "transactions", { period, type, page }],
    queryFn: () => api<TransactionList>("/finance/transactions", { query: { period, type: type === "all" ? undefined : type, page, pageSize: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
  const meta = list.data?.meta;
  const locked = meta?.lastClosed ? period <= meta.lastClosed : false;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-2">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" aria-label="Bulan sebelumnya" onClick={() => setPeriod(addMonths(period, -1))}>
            <ChevronLeft className="size-4" />
          </Button>
          <h2 className="m-0 min-w-[170px] text-center text-[23px]">{periodLabel(period, true)}</h2>
          <Button size="sm" variant="ghost" aria-label="Bulan berikutnya" disabled={period >= current} onClick={() => setPeriod(addMonths(period, 1))}>
            <ChevronRight className="size-4" />
          </Button>
          {locked && (
            <span className="ml-2 flex items-center gap-1 text-[12.5px] text-muted">
              <Lock className="size-3.5" /> Buku ditutup
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Jenis transaksi"
            value={type}
            onChange={setType}
            options={[
              { value: "all", label: "Semua" },
              { value: "IN", label: "Masuk" },
              { value: "OUT", label: "Keluar" },
            ]}
          />
          <Button size="sm" disabled={locked} onClick={() => setEditing("new")}>
            Tambah transaksi
          </Button>
        </div>
      </div>

      {meta && (
        <div className="civic-card flex flex-wrap gap-6 p-4 text-sm md:p-5">
          <span>
            Masuk <strong className="font-mono">{rupiah(meta.income)}</strong>
          </span>
          <span>
            Keluar <strong className="font-mono text-secondary">{rupiah(meta.expense)}</strong>
          </span>
          <span>
            Selisih <strong className="font-mono">{rupiah(meta.income - meta.expense)}</strong>
          </span>
        </div>
      )}

      {list.isPending && <RowsSkeleton header={false} columns="90px minmax(0,1fr) 120px 36px" rows={6} label="Memuat transaksi…" />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {!list.isPlaceholderData && list.data?.data.length === 0 && (
        <EmptyState title="Belum ada transaksi bulan ini">Setoran RT yang dicatat otomatis masuk sebagai pemasukan.</EmptyState>
      )}
      {!!list.data?.data.length && (
        <div className="civic-table-wrap flex flex-col overflow-x-auto px-4">
          {list.data.data.map((t) => (
            <div
              key={t.id}
              className="grid grid-cols-[90px_minmax(0,1fr)_auto_36px] items-center gap-3 border-b border-outline-variant/30 py-2.5 text-sm"
            >
              <span className="text-[12.5px] text-muted">{formatDateOnly(t.date)}</span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate font-semibold">{t.description}</span>
                <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
                  {t.source === "DEPOSIT" && <Badge tone="done">Setoran RT</Badge>}
                  {t.createdBy}
                  {t.hasProof ? (
                    <button
                      type="button"
                      className="flex items-center gap-0.5 text-secondary underline"
                      onClick={() => openProof(`/finance/transactions/${t.id}/proof`, `bukti-${t.date}`).catch(() => toast.error("Gagal membuka bukti."))}
                    >
                      <Paperclip className="size-3" /> bukti
                    </button>
                  ) : (
                    t.source === "MANUAL" && t.type === "OUT" && <span className="text-secondary">tanpa bukti</span>
                  )}
                </span>
              </span>
              <span className={cn("font-mono text-[13px]", t.type === "OUT" && "text-secondary")}>
                {t.type === "OUT" ? `− ${rupiah(t.amount)}` : `+ ${rupiah(t.amount)}`}
              </span>
              <span>
                {t.canEdit && (
                  <ActionMenu
                    items={[
                      { label: "Ubah", onSelect: () => setEditing(t) },
                      { label: "Hapus", onSelect: () => setDeleting(t), danger: true },
                    ]}
                  />
                )}
              </span>
            </div>
          ))}
          {list.data.meta.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.meta.total} onChange={setPage} />}
        </div>
      )}

      <TransactionDialog item={editing} defaultDate={period === current ? todayYmd() : `${period}-01`} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Hapus transaksi?"
        confirmLabel="Hapus"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          try {
            await api(`/finance/transactions/${deleting!.id}`, { method: "DELETE" });
            toast.success("Transaksi dihapus.");
            qc.invalidateQueries({ queryKey: ["finance"] });
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal menghapus.");
          }
          setDeleting(null);
        }}
      >
        <strong>{deleting?.description}</strong> ({deleting && rupiah(deleting.amount)}) akan dihapus dari kas RW.
      </ConfirmDialog>
    </section>
  );
}

function TransactionDialog({ item, defaultDate, onClose }: { item: CashTransaction | "new" | null; defaultDate: string; onClose: () => void }) {
  return (
    <Modal open={item !== null} onClose={onClose} title={item === "new" ? "Tambah transaksi" : "Ubah transaksi"} size="md">
      {item !== null && (
        <TransactionForm key={item === "new" ? "new" : item.id} item={item === "new" ? null : item} defaultDate={defaultDate} onClose={onClose} />
      )}
    </Modal>
  );
}

function TransactionForm({ item, defaultDate, onClose }: { item: CashTransaction | null; defaultDate: string; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [type, setType] = useState<"IN" | "OUT">(item?.type ?? "OUT");
  const [amount, setAmount] = useState<number | null>(item?.amount ?? null);
  const [description, setDescription] = useState(item?.description ?? "");
  const [date, setDate] = useState(item?.date ?? defaultDate);
  const [file, setFile] = useState<File | null>(null);
  const [removeProof, setRemoveProof] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount) return setError("Isi jumlah transaksi.");
    if (description.trim().length < 3) return setError("Keterangan minimal 3 karakter.");
    const body = new FormData();
    if (item) body.append("version", String(item.version));
    if (!item || type !== item.type) body.append("type", type);
    if (!item || amount !== item.amount) body.append("amount", String(amount));
    if (!item || description.trim() !== item.description) body.append("description", description.trim());
    if (!item || date !== item.date) body.append("date", date);
    if (file) body.append("file", file);
    else if (removeProof) body.append("removeProof", "true");
    setBusy(true);
    try {
      await api(item ? `/finance/transactions/${item.id}` : "/finance/transactions", { method: item ? "PATCH" : "POST", form: body });
      toast.success(item ? "Transaksi diperbarui." : "Transaksi dicatat.");
      qc.invalidateQueries({ queryKey: ["finance"] });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Segmented
        label="Jenis"
        value={type}
        onChange={setType}
        options={[
          { value: "OUT", label: "Pengeluaran" },
          { value: "IN", label: "Pemasukan" },
        ]}
      />
      <Field label="Jumlah" required>
        {(p) => <MoneyInput {...p} value={amount} onChange={setAmount} placeholder="0" />}
      </Field>
      <Field label="Keterangan" required>
        {(p) => (
          <Input
            {...p}
            value={description}
            maxLength={200}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={type === "OUT" ? "Beli 5 lampu jalan LED" : "Donasi warga untuk 17-an"}
          />
        )}
      </Field>
      <Field label="Tanggal" required>
        {(p) => <Input {...p} type="date" value={date} max={todayYmd()} onChange={(e) => setDate(e.target.value)} />}
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-ink/70">Bukti (nota/kuitansi, JPG/PNG/PDF ≤ 5 MB){type === "OUT" && " · disarankan untuk pengeluaran"}</span>
        {file || (item?.hasProof && !removeProof) ? (
          <span className="flex items-center justify-between gap-2 border border-line px-2 py-1.5 text-[13px]">
            <span className="truncate">{file ? file.name : "Bukti tersimpan"}</span>
            <button type="button" aria-label="Hapus bukti" onClick={() => (file ? setFile(null) : setRemoveProof(true))}>
              <X className="size-4" />
            </button>
          </span>
        ) : (
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 self-start border border-line px-3 text-[13px] font-semibold hover:bg-surface-container-low">
            <Paperclip className="size-4" aria-hidden /> Lampirkan bukti
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > MAX_PROOF) return setError("Ukuran bukti maksimal 5 MB.");
                setError(null);
                setFile(f);
              }}
            />
          </label>
        )}
      </div>
      {error && <span className="text-[13px] text-secondary">{error}</span>}
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" loading={busy}>
          Simpan
        </Button>
      </div>
    </form>
  );
}
