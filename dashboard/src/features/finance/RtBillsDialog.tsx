import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Paperclip, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateOnly, rupiah } from "@/lib/format";
import type { Deposit, PaymentMethod, RtBills } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, SectionHeader, Segmented } from "@/components/ui/Page";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { DEPOSIT_STATUS, METHOD_LABEL, todayYmd } from "./labels";
import { NoteDialog, openProof } from "./shared";

const MAX_PROOF = 5 * 1024 * 1024;

/**
 * Tagihan setoran satu RT: catat setoran, tunggakan, riwayat setoran.
 * Dengan dueId (dibuka dari detail iuran): hanya iuran itu beserta setorannya.
 */
export function RtBillsDialog({ rtId, dueId, onClose }: { rtId: string; dueId?: string; onClose: () => void }) {
  const detail = useQuery({ queryKey: ["finance", "rt", rtId], queryFn: () => api<RtBills>(`/finance/rts/${rtId}/bills`) });
  const d = useMemo(() => {
    const all = detail.data;
    if (!all || !dueId) return all;
    return { ...all, dues: all.dues.filter((x) => x.id === dueId), deposits: all.deposits.filter((p) => p.items.some((i) => i.dueId === dueId)) };
  }, [detail.data, dueId]);
  const dueName = dueId ? d?.dues[0]?.name : undefined;
  return (
    <Modal open onClose={onClose} title={d ? `Setoran ${d.rt.code}${dueName ? ` · ${dueName}` : d.rt.name ? ` · ${d.rt.name}` : ""}` : "Setoran RT"} size="xl">
      {detail.isPending && <DetailSkeleton asideWidth="minmax(0,1fr)" label="Memuat tagihan RT…" />}
      {detail.isError && <ErrorState error={detail.error} onRetry={() => detail.refetch()} />}
      {d && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <section className="flex flex-col gap-2">
              <SectionHeader title="Tunggakan" />
              {d.dues.every((x) => !x.arrears.count) && <span className="text-[13px] text-muted">Tidak ada tunggakan.</span>}
              {d.dues
                .filter((x) => x.arrears.count)
                .map((x) => (
                  <div key={x.id} className="flex justify-between gap-2 border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
                    <span>
                      <strong>{x.name}</strong> · {x.arrears.label}
                    </span>
                    <span className="font-mono">{rupiah(x.arrears.amount)}</span>
                  </div>
                ))}
            </section>
            <DepositHistory deposits={d.deposits} rtId={rtId} />
          </div>
          <aside className="self-start">
            <DepositForm detail={d} />
          </aside>
        </div>
      )}
    </Modal>
  );
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["finance"] });
}

/**
 * Pilih bulan yang dibayar per iuran (default: tunggakan terlama), opsional sampai bulan tertentu untuk bayar beberapa bulan sekaligus.
 * mode "rw": Admin RW mencatat setoran yang diterima (langsung lunas).
 * mode "rt": pengurus RT mengirim pembayaran + bukti (menunggu verifikasi RW).
 */
export function DepositForm({ detail: d, mode = "rw" }: { detail: RtBills; mode?: "rw" | "rt" }) {
  const isRt = mode === "rt";
  const toast = useToast();
  const refresh = useRefresh();
  const defaultPick = useMemo(
    () => Object.fromEntries(d.dues.map((x) => [x.id, x.payable.find((i) => i.status === "OVERDUE")?.period ?? ""])) as Record<string, string>,
    [d.dues],
  );
  /** Iuran → kunci periode yang dibayar ("" = tidak dibayar). */
  const [picked, setPicked] = useState<Record<string, string>>(defaultPick);
  /** Iuran → sampai periode ("" = hanya bulan yang dipilih). */
  const [until, setUntil] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<PaymentMethod>("TRANSFER");
  const [paidAt, setPaidAt] = useState(todayYmd());
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setPicked(defaultPick);
    setUntil({});
  }, [defaultPick]);

  /** Tagihan yang dibayar untuk satu iuran: bulan dipilih s.d. "sampai bulan" (bila diisi). */
  const itemsOf = (x: RtBills["dues"][number]) => {
    const from = picked[x.id];
    if (!from) return [];
    const to = until[x.id] && until[x.id] > from ? until[x.id] : from;
    return x.payable.filter((i) => i.period >= from && i.period <= to);
  };
  const selected = d.dues.flatMap((x) => itemsOf(x).map((i) => ({ due: x, item: i })));
  const total = selected.reduce((s, x) => s + x.item.amount, 0);

  const submit = async () => {
    const body = new FormData();
    if (!isRt) body.append("rtId", d.rt.id);
    body.append("items", JSON.stringify(selected.map((x) => ({ dueId: x.due.id, period: x.item.period }))));
    body.append("paidAt", paidAt);
    body.append("method", method);
    if (note.trim()) body.append("note", note.trim());
    if (file) body.append("file", file);
    if (isRt && method === "TRANSFER" && !file) return setError("Lampirkan bukti transfer.");
    setBusy(true);
    setError(null);
    try {
      const dep = await api<Deposit>(isRt ? "/finance/rt-deposits" : "/finance/deposits", { method: "POST", form: body });
      toast.success(
        isRt
          ? `Pembayaran ${rupiah(dep.amount)} dikirim (${dep.code}). Menunggu verifikasi RW.`
          : `Setoran ${d.rt.code} ${rupiah(dep.amount)} dicatat & masuk kas RW (${dep.code}).`,
      );
      setNote("");
      setFile(null);
      refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : isRt ? "Gagal mengirim pembayaran." : "Gagal mencatat setoran.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="civic-card flex flex-col gap-3 p-4 md:p-5">
      <h3 className="m-0 border-b border-outline-variant pb-2 text-lg">{isRt ? "Kirim pembayaran" : "Catat setoran"}</h3>
      {d.dues.every((x) => !x.payable.length) ? (
        <span className="text-[13px] text-muted">{isRt ? "Tidak ada tagihan yang perlu dibayar." : "Tidak ada tagihan yang bisa dicatat untuk RT ini."}</span>
      ) : (
        <>
          {d.dues
            .filter((x) => x.payable.length)
            .map((x) => {
              const from = picked[x.id] ?? "";
              const items = itemsOf(x);
              const later = x.payable.filter((i) => from && i.period > from);
              const optionText = (i: (typeof x.payable)[number]) => `${i.label}${i.status === "OVERDUE" ? " (menunggak)" : ""}`;
              return (
                <div key={x.id} className="flex flex-col gap-1.5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Field label={`${x.name} · bulan dibayar`}>
                      {(p) => (
                        <Select
                          {...p}
                          value={from}
                          onChange={(e) => {
                            setPicked((v) => ({ ...v, [x.id]: e.target.value }));
                            setUntil((v) => ({ ...v, [x.id]: v[x.id] && v[x.id] > e.target.value ? v[x.id] : "" }));
                          }}
                        >
                          <option value="">Tidak dibayar</option>
                          {x.payable.map((i) => (
                            <option key={i.period} value={i.period}>
                              {optionText(i)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                    {later.length > 0 && (
                      <Field label="Sampai bulan (opsional)">
                        {(p) => (
                          <Select {...p} value={until[x.id] ?? ""} onChange={(e) => setUntil((v) => ({ ...v, [x.id]: e.target.value }))}>
                            <option value="">(hanya 1 bulan)</option>
                            {later.map((i) => (
                              <option key={i.period} value={i.period}>
                                {optionText(i)}
                              </option>
                            ))}
                          </Select>
                        )}
                      </Field>
                    )}
                  </div>
                  {items.length > 0 && (
                    <span className="text-[12.5px] text-muted">
                      {items.length > 1 && `${items.length} bulan · `}
                      <strong className="font-mono text-ink">{rupiah(items.reduce((sum, i) => sum + i.amount, 0))}</strong>
                      {items.length === 1 && items[0].households !== null && ` (${items[0].households} KK × ${rupiah(items[0].perHousehold ?? 0)})`}
                    </span>
                  )}
                </div>
              );
            })}
          <Segmented
            label="Metode"
            value={method}
            onChange={(m) => {
              setMethod(m);
              setError(null);
            }}
            options={[
              { value: "TRANSFER", label: "Transfer" },
              { value: "CASH", label: "Tunai" },
            ]}
          />
          <Field label={isRt ? "Tanggal bayar / transfer" : "Tanggal diterima"}>
            {(p) => <Input {...p} type="date" value={paidAt} max={todayYmd()} onChange={(e) => setPaidAt(e.target.value)} />}
          </Field>
          <Field label="Catatan (opsional)">
            {(p) => (
              <Input {...p} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Mis. transfer dari rekening Bendahara RT" />
            )}
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-ink/70">Bukti {isRt && method === "TRANSFER" ? "transfer (wajib" : "(opsional"}, JPG/PNG/PDF ≤ 5 MB)</span>
            {file ? (
              <span className="flex items-center justify-between gap-2 border border-line px-2 py-1.5 text-[13px]">
                <span className="truncate">{file.name}</span>
                <button type="button" aria-label="Hapus bukti" onClick={() => setFile(null)}>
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
          <div className="flex items-center justify-between border-t border-line pt-3">
            <span className="text-sm">
              {selected.length} tagihan · <strong className="font-mono">{rupiah(total)}</strong>
            </span>
            <Button disabled={!selected.length} loading={busy} onClick={submit}>
              {isRt ? "Kirim untuk diverifikasi" : "Catat lunas"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Riwayat setoran dengan status & bukti. Admin RW (mode "rw") bisa membatalkan setoran yang lunas (salah catat);
 * pengurus RT (mode "rt") bisa membatalkan kiriman yang belum diverifikasi.
 */
export function DepositHistory({ deposits, rtId, showRt = false, mode = "rw" }: { deposits: Deposit[]; rtId?: string; showRt?: boolean; mode?: "rw" | "rt" }) {
  const toast = useToast();
  const refresh = useRefresh();
  const [voiding, setVoiding] = useState<Deposit | null>(null);
  const [cancelling, setCancelling] = useState<Deposit | null>(null);
  const proofPath = (p: Deposit) => (mode === "rt" ? `/finance/rt-deposits/${p.id}/proof` : `/finance/deposits/${p.id}/proof`);
  return (
    <section className="civic-table-wrap flex flex-col overflow-x-auto px-4">
      <SectionHeader title="Riwayat setoran" />
      {deposits.length === 0 && <span className="py-3 text-[13px] text-muted">Belum ada setoran{rtId ? " dari RT ini" : ""}.</span>}
      {deposits.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/30 py-2.5 text-sm">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className={cn("font-semibold", ["VOID", "REJECTED", "CANCELLED"].includes(p.status) && "text-muted line-through")}>
              {showRt && `${p.rt.code} · `}
              {p.itemsLabel} · <span className="font-mono">{rupiah(p.amount)}</span>
            </span>
            <span className="text-[12.5px] text-muted">
              {p.code} · {METHOD_LABEL[p.method]} · dibayar {formatDateOnly(p.paidAt)} · {p.submittedVia === "RT" ? "dikirim" : "dicatat"} {p.recordedBy}
              {p.submittedVia === "RT" && p.status === "RECORDED" && p.reviewedBy && <> · disetujui {p.reviewedBy}</>}
              {p.note && <> · “{p.note}”</>}
              {p.status === "REJECTED" && (
                <>
                  {" "}
                  · ditolak {p.reviewedBy}: <strong className="text-secondary">“{p.reviewNote}”</strong>
                </>
              )}
              {p.voidNote && (
                <>
                  {" "}
                  · dibatalkan {p.voidedBy}: “{p.voidNote}”
                </>
              )}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            {p.status !== "RECORDED" && <Badge tone={DEPOSIT_STATUS[p.status].tone}>{DEPOSIT_STATUS[p.status].label}</Badge>}
            {p.hasProof && (
              <Button size="sm" variant="ghost" onClick={() => openProof(proofPath(p), `bukti-${p.code}`).catch(() => toast.error("Gagal membuka bukti."))}>
                Bukti
              </Button>
            )}
            {mode === "rw" && p.status === "RECORDED" && (
              <Button size="sm" variant="ghost" onClick={() => setVoiding(p)}>
                Batalkan
              </Button>
            )}
            {mode === "rt" && p.status === "PENDING" && (
              <Button size="sm" variant="ghost" onClick={() => setCancelling(p)}>
                Batalkan kiriman
              </Button>
            )}
          </span>
        </div>
      ))}
      <ConfirmDialog
        open={cancelling !== null}
        title="Batalkan kiriman setoran?"
        confirmLabel="Batalkan kiriman"
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          try {
            await api(`/finance/rt-deposits/${cancelling!.id}`, { method: "DELETE" });
            toast.success("Kiriman dibatalkan. Tagihannya bisa dikirim ulang.");
            refresh();
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal membatalkan kiriman.");
          }
          setCancelling(null);
        }}
      >
        {cancelling && `${cancelling.itemsLabel} (${rupiah(cancelling.amount)}) belum diverifikasi RW. Batalkan bila salah kirim.`}
      </ConfirmDialog>
      <NoteDialog
        open={voiding !== null}
        title="Batalkan setoran?"
        description={
          voiding
            ? `${voiding.rt.code} · ${voiding.itemsLabel} (${rupiah(voiding.amount)}) kembali menjadi belum lunas dan pemasukan kas RW-nya dihapus. Gunakan hanya bila salah catat.`
            : ""
        }
        label="Alasan pembatalan"
        confirmLabel="Batalkan setoran"
        onClose={() => setVoiding(null)}
        onSubmit={async (note) => {
          await api(`/finance/deposits/${voiding!.id}/void`, { method: "POST", body: { version: voiding!.version, note } });
          toast.success("Setoran dibatalkan.");
          setVoiding(null);
          refresh();
        }}
      />
    </section>
  );
}
