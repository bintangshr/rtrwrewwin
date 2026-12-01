import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { formatDateOnly, formatDateTime, rupiah } from "@/lib/format";
import type { Deposit, Paginated } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState, Pagination } from "@/components/ui/Page";
import { CardsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { METHOD_LABEL } from "./labels";
import { NoteDialog, ProofPreview } from "./shared";

const PAGE_SIZE = 20;

/** Antrean verifikasi setoran yang dikirim pengurus RT: setujui (lunas & masuk kas RW) atau tolak dengan alasan. */
export function VerifyTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const queue = useQuery({
    queryKey: ["finance", "deposits", "pending", page],
    queryFn: () => api<Paginated<Deposit> & { meta: { pending: number } }>("/finance/deposits", { query: { status: "PENDING", page, pageSize: PAGE_SIZE } }),
  });
  const total = queue.data?.meta.total ?? 0;
  // Setelah setoran terakhir di halaman ini diproses, mundur ke halaman yang masih berisi.
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    if (queue.data && page > lastPage) setPage(lastPage);
  }, [queue.data, page, lastPage]);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Deposit | null>(null);
  const [approving, setApproving] = useState<Deposit | null>(null);

  const approve = async (d: Deposit) => {
    setBusy(d.id);
    try {
      await api(`/finance/deposits/${d.id}/approve`, { method: "POST", body: { version: d.version } });
      toast.success(`Setoran ${d.rt.code} ${rupiah(d.amount)} disetujui & masuk kas RW.`);
      await qc.invalidateQueries({ queryKey: ["finance"] });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menyetujui setoran.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5 border-b border-outline-variant pb-2">
        <h2 className="m-0 text-[23px]">Verifikasi setoran RT</h2>
        <span className="text-[13px] text-muted">
          Setoran yang dikirim pengurus RT beserta bukti. Cocokkan dengan mutasi rekening / uang yang diterima sebelum menyetujui; yang disetujui langsung lunas
          dan masuk kas RW pada tanggal hari ini.
        </span>
      </div>
      {queue.isPending && <CardsSkeleton count={2} className="grid-cols-1 lg:grid-cols-2" cardClassName="h-72" label="Memuat antrean verifikasi…" />}
      {queue.isError && <ErrorState error={queue.error} onRetry={() => queue.refetch()} />}
      {queue.data?.data.length === 0 && <EmptyState title="Tidak ada setoran yang menunggu">Setoran yang dikirim pengurus RT akan muncul di sini.</EmptyState>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {queue.data?.data.map((d) => (
          <article key={d.id} className="civic-card gap-3 p-4 md:p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="flex flex-col gap-0.5">
                <span className="text-lg font-semibold">
                  {d.rt.code} · <span className="font-mono">{rupiah(d.amount)}</span>
                </span>
                <span className="text-[12.5px] text-muted">
                  {d.code} · dikirim {d.recordedBy} · {formatDateTime(d.createdAt)}
                </span>
              </span>
            </div>
            <div className="flex flex-col border-y border-line py-2 text-sm">
              {d.items.map((i) => (
                <span key={`${i.dueId}|${i.period}`} className="flex justify-between gap-2">
                  <span>
                    {i.dueName} · {i.label}
                    {i.households !== null && <span className="text-muted"> · {i.households} KK</span>}
                  </span>
                  <span className="font-mono text-[13px]">{rupiah(i.amount)}</span>
                </span>
              ))}
            </div>
            <span className="text-[13px]">
              {METHOD_LABEL[d.method]} · dibayar {formatDateOnly(d.paidAt)}
              {d.note && <> · “{d.note}”</>}
            </span>
            {d.hasProof ? (
              <ProofPreview path={`/finance/deposits/${d.id}/proof`} type={d.proofType} name={d.code} />
            ) : (
              <span className="border border-dashed border-line px-3 py-6 text-center text-[13px] text-muted">
                Tanpa bukti (tunai). Pastikan uang sudah diterima.
              </span>
            )}
            <div className="flex justify-end gap-2 border-t border-line pt-3">
              <Button variant="outline" onClick={() => setRejecting(d)}>
                Tolak
              </Button>
              <Button loading={busy === d.id} onClick={() => setApproving(d)}>
                Setujui
              </Button>
            </div>
          </article>
        ))}
      </div>
      <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
      <ConfirmDialog
        open={approving !== null}
        title="Setujui setoran?"
        confirmLabel="Setujui & masukkan ke kas"
        onClose={() => setApproving(null)}
        onConfirm={() => approve(approving!)}
      >
        {approving && (
          <>
            Setoran <strong>{approving.rt.code}</strong> sebesar <strong className="font-mono">{rupiah(approving.amount)}</strong> (
            {approving.itemsLabel}) akan ditandai lunas dan masuk kas RW hari ini. Pastikan uangnya sudah diterima.
          </>
        )}
      </ConfirmDialog>
      <NoteDialog
        open={rejecting !== null}
        title="Tolak setoran?"
        description={
          rejecting ? `${rejecting.rt.code} · ${rejecting.itemsLabel} (${rupiah(rejecting.amount)}). Alasan tampil di pengurus RT agar bisa dikirim ulang.` : ""
        }
        label="Alasan penolakan"
        confirmLabel="Tolak setoran"
        onClose={() => setRejecting(null)}
        onSubmit={async (note) => {
          await api(`/finance/deposits/${rejecting!.id}/reject`, { method: "POST", body: { version: rejecting!.version, note } });
          toast.success("Setoran ditolak. Pengurus RT bisa mengirim ulang.");
          setRejecting(null);
          await qc.invalidateQueries({ queryKey: ["finance"] });
        }}
      />
    </section>
  );
}
