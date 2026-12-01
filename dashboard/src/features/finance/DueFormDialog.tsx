import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { DueBasis, DueComponent, DueDetail, DueRate, DueSchedule, RtSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Switch } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { addMonths, monthName, SCHEDULE_LABEL, todayYmd } from "./labels";
import { MoneyInput } from "./shared";

export const useRts = () => useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts") });

// ───────────── Nominal per RT ─────────────

/** Nominal per RT (id RT → rupiah). Kosong / Rp 0 = RT tersebut tidak ditagih. */
type AmountsState = Record<string, number | null>;

const amountsStateFrom = (rate: DueRate | null | undefined): AmountsState => Object.fromEntries((rate?.amounts ?? []).map((a) => [a.rtId, a.amount]));
const amountsFromState = (s: AmountsState) =>
  Object.entries(s)
    .filter(([, v]) => v !== null && v > 0)
    .map(([rtId, amount]) => ({ rtId, amount: amount! }));

function AmountsEditor({ value, onChange }: { value: AmountsState; onChange: (v: AmountsState) => void }) {
  const rts = useRts();
  const [all, setAll] = useState<number | null>(null);
  const list = rts.data?.data ?? [];
  const total = Object.values(value).reduce<number>((s, v) => s + (v ?? 0), 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2 border-b border-outline-variant/30 pb-3">
        <Field label="Isi semua RT dengan nominal yang sama">{(p) => <MoneyInput {...p} value={all} onChange={setAll} className="w-48" />}</Field>
        <Button size="sm" variant="outline" disabled={all === null} onClick={() => onChange(Object.fromEntries(list.map((rt) => [rt.id, all])))}>
          Terapkan ke {list.length} RT
        </Button>
      </div>
      {rts.isPending && <span className="text-[13px] text-muted">Memuat daftar RT…</span>}
      <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {list.map((rt) => (
          <div key={rt.id} className="grid grid-cols-[minmax(0,1fr)_170px] items-center gap-3">
            <span className="text-sm">
              {rt.code}
              {rt.name && <span className="text-[12px] text-muted"> · {rt.name}</span>}
            </span>
            <MoneyInput value={value[rt.id] ?? null} aria-label={`Nominal ${rt.code}`} onChange={(v) => onChange({ ...value, [rt.id]: v })} />
          </div>
        ))}
      </div>
      <span className="text-[12.5px] text-muted">
        RT yang dikosongkan tidak ditagih. Total per periode <strong className="font-mono text-ink">{rupiah(total)}</strong>.
      </span>
    </div>
  );
}

// ───────────── Rincian item per KK ─────────────

/** Item per KK: nominal bawaan + nominal khusus per RT (id RT → rupiah; kosong = pakai bawaan). */
type ComponentRow = { label: string; amount: number | null; rt: Record<string, number | null> };
type ComponentsState = { perRt: boolean; items: ComponentRow[] };

/** Bawaan iuran per KK: 3 item (bisa diganti nama / ditambah / dihapus). */
const DEFAULT_ITEMS = ["Keamanan", "Kebersihan", "Operasional"];
const componentsStateFrom = (rate: DueRate | null | undefined): ComponentsState =>
  rate?.components.length
    ? {
        perRt: rate.components.some((c) => c.rtAmounts?.length),
        items: rate.components.map((c) => ({ label: c.label, amount: c.amount, rt: Object.fromEntries((c.rtAmounts ?? []).map((a) => [a.rtId, a.amount])) })),
      }
    : { perRt: false, items: DEFAULT_ITEMS.map((label) => ({ label, amount: null, rt: {} })) };
const componentsFromState = (s: ComponentsState): DueComponent[] =>
  s.items
    .filter((c) => c.label.trim())
    .map((c) => {
      const amount = c.amount ?? 0;
      const rtAmounts = s.perRt
        ? Object.entries(c.rt)
            .filter(([, v]) => v !== null && v !== amount)
            .map(([rtId, v]) => ({ rtId, amount: v! }))
        : [];
      return { label: c.label.trim(), amount, ...(rtAmounts.length && { rtAmounts }) };
    });
/** Nominal per KK untuk satu RT (tanpa rtId: nominal bawaan). */
const perHouseholdFor = (s: ComponentsState, rtId?: string) =>
  s.items.reduce((sum, c) => sum + ((rtId && s.perRt ? c.rt[rtId] : null) ?? c.amount ?? 0), 0);

function ComponentsEditor({ value, onChange }: { value: ComponentsState; onChange: (v: ComponentsState) => void }) {
  const rts = useRts();
  const list = rts.data?.data ?? [];
  const items = value.items;
  const setItems = (next: ComponentRow[]) => onChange({ ...value, items: next });
  const set = (i: number, patch: Partial<ComponentRow>) => setItems(items.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[12.5px] text-muted">Nama, jumlah, dan nominal item bebas diatur; bisa diubah lagi lewat “Nominal baru”.</span>
      {items.map((c, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_170px_36px] items-center gap-2">
          <Input value={c.label} maxLength={40} placeholder="Nama item, mis. Keamanan" aria-label={`Nama item ${i + 1}`} onChange={(e) => set(i, { label: e.target.value })} />
          <MoneyInput
            value={c.amount}
            aria-label={`Nominal per KK item ${i + 1}`}
            title={value.perRt ? "Nominal bawaan untuk RT yang tidak diisi khusus" : undefined}
            onChange={(amount) => set(i, { amount })}
          />
          <button
            type="button"
            aria-label="Hapus item"
            disabled={items.length === 1}
            onClick={() => setItems(items.filter((_, j) => j !== i))}
            className="grid size-9 place-items-center border border-line hover:bg-surface-container-low disabled:opacity-40"
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
      {items.length < 10 && (
        <Button size="sm" variant="outline" className="self-start" onClick={() => setItems([...items, { label: "", amount: null, rt: {} }])}>
          <Plus className="size-4" /> Tambah item
        </Button>
      )}

      <div className="mt-2 flex items-center gap-3 text-sm">
        <Switch checked={value.perRt} label="Nominal berbeda untuk RT tertentu" onChange={(perRt) => onChange({ ...value, perRt })} />
        Nominal berbeda untuk RT tertentu
      </div>
      {value.perRt && (
        <div className="flex flex-col gap-2">
          <span className="text-[12.5px] text-muted">
            Kolom kosong memakai nominal di atas (bawaan). Isi 0 bila item tersebut tidak ditagih di RT itu.
          </span>
          {rts.isPending && <span className="text-[13px] text-muted">Memuat daftar RT…</span>}
          <div className="civic-table-wrap max-w-full overflow-x-auto px-3">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-container-low text-left">
                  <th className="px-2 py-1.5 font-semibold">RT</th>
                  {items.map((c, i) => (
                    <th key={i} className="min-w-[130px] px-2 py-1.5 font-semibold">
                      {c.label.trim() || `Item ${i + 1}`}
                    </th>
                  ))}
                  <th className="px-2 py-1.5 text-right font-semibold">Per KK</th>
                </tr>
              </thead>
              <tbody>
                {list.map((rt) => (
                  <tr key={rt.id} className="border-b border-outline-variant/30 last:border-0">
                    <td className="whitespace-nowrap px-2 py-1">{rt.code}</td>
                    {items.map((c, i) => (
                      <td key={i} className="px-2 py-1">
                        <MoneyInput
                          value={c.rt[rt.id] ?? null}
                          placeholder={(c.amount ?? 0).toLocaleString("id-ID")}
                          aria-label={`${c.label || `Item ${i + 1}`} ${rt.code}`}
                          onChange={(v) => set(i, { rt: { ...c.rt, [rt.id]: v } })}
                        />
                      </td>
                    ))}
                    <td className="whitespace-nowrap px-2 py-1 text-right font-mono">{rupiah(perHouseholdFor(value, rt.id))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <span className="text-[12.5px] text-muted">
        {value.perRt ? "Bawaan per KK" : "Per KK"} <strong className="font-mono text-ink">{rupiah(perHouseholdFor(value))}</strong>. Tagihan tiap RT = nominal per KK
        RT tersebut × jumlah KK aktif RT pada bulan tagihan (dihitung dari Data Warga). Tagihan yang sudah lunas tidak berubah.
      </span>
    </div>
  );
}

const BASIS_OPTIONS: { value: DueBasis; label: string }[] = [
  { value: "PER_HOUSEHOLD", label: "Per KK (rincian item × jumlah KK)" },
  { value: "PER_RT", label: "Nominal tetap per RT" },
];

const ErrorBox = ({ error }: { error: string | null }) =>
  error ? (
    <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
      {error}
    </div>
  ) : null;

const DayInput = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => (
  <Field label="Jatuh tempo (tanggal)">
    {(p) => <Input {...p} type="number" min={1} max={28} value={value} onChange={(e) => onChange(Math.min(28, Math.max(1, Number(e.target.value) || 1)))} />}
  </Field>
);

// ───────────── Dialog buat / ubah iuran ─────────────

type FormState = {
  name: string;
  description: string;
  schedule: DueSchedule;
  startPeriod: string;
  endPeriod: string;
  dueDay: number;
  dueMonth: number;
  dueDate: string;
  basis: DueBasis;
  amounts: AmountsState;
  components: ComponentsState;
};

const initialState = (due?: DueDetail): FormState => ({
  name: due?.name ?? "",
  description: due?.description ?? "",
  schedule: due?.schedule ?? "MONTHLY",
  startPeriod: due?.startPeriod ?? todayYmd().slice(0, 7),
  endPeriod: due?.endPeriod ?? "",
  dueDay: due?.dueDay ?? 10,
  dueMonth: due?.dueMonth ?? 12,
  dueDate: due?.dueDate ?? "",
  basis: due?.basis ?? "PER_HOUSEHOLD",
  amounts: amountsStateFrom(due?.currentRate),
  components: componentsStateFrom(due?.currentRate),
});

/** Nominal yang dikirim sesuai dasar hitung. */
const rateBody = (basis: DueBasis, amounts: AmountsState, components: ComponentsState) =>
  basis === "PER_HOUSEHOLD" ? { components: componentsFromState(components) } : { amounts: amountsFromState(amounts) };
const rateFilled = (basis: DueBasis, amounts: AmountsState, components: ComponentsState) =>
  basis === "PER_HOUSEHOLD"
    ? componentsFromState(components).some((c) => c.amount > 0 || c.rtAmounts?.some((a) => a.amount > 0))
    : amountsFromState(amounts).length > 0;

/** Buat iuran setoran baru, atau ubah iuran (nama, jatuh tempo, bulan berhenti, batas bayar). Nominal diubah lewat "Nominal baru". */
export function DueFormDialog({ open, due, onClose, onSaved }: { open: boolean; due?: DueDetail; onClose: () => void; onSaved: (due: DueDetail) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [s, setS] = useState<FormState>(() => initialState(due));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setS(initialState(due));
      setError(null);
    }
  }, [open, due]);
  const set = (patch: Partial<FormState>) => setS((x) => ({ ...x, ...patch }));
  const editing = Boolean(due);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const common = {
        name: s.name.trim(),
        description: s.description.trim() || undefined,
        ...(s.schedule === "ONCE" ? { dueDate: s.dueDate || null } : { dueDay: s.dueDay }),
      };
      const saved = editing
        ? await api<DueDetail>(`/finance/dues/${due!.id}`, {
            method: "PATCH",
            body: { version: due!.version, ...common, ...(s.schedule !== "ONCE" && { endPeriod: s.endPeriod || null }) },
          })
        : await api<DueDetail>("/finance/dues", {
            method: "POST",
            body: {
              ...common,
              schedule: s.schedule,
              startPeriod: s.startPeriod,
              ...(s.schedule === "YEARLY" && { dueMonth: s.dueMonth }),
              basis: s.basis,
              ...rateBody(s.basis, s.amounts, s.components),
            },
          });
      toast.success(editing ? "Iuran diperbarui." : `Iuran “${saved.name}” dibuat.`);
      await qc.invalidateQueries({ queryKey: ["finance"] });
      onSaved(saved);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal menyimpan iuran.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? `Ubah iuran · ${due!.name}` : "Buat iuran setoran RT"} size="lg">
      <div className="flex flex-col gap-5">
        <ErrorBox error={error} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nama iuran" required>
            {(p) => (
              <Input {...p} value={s.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} placeholder="mis. Setoran bulanan, Iuran HUT RI" />
            )}
          </Field>
          <Field label="Keterangan (opsional)">
            {(p) => <Input {...p} value={s.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} />}
          </Field>
        </div>

        <section className="flex flex-col gap-3">
          <h3 className="m-0 border-b border-line pb-1 text-lg">Jadwal tagih</h3>
          {editing ? (
            <span className="text-sm">
              {SCHEDULE_LABEL[s.schedule]} <span className="text-[12px] text-muted">(jadwal tidak bisa diubah)</span>
            </span>
          ) : (
            <Segmented
              label="Jadwal"
              value={s.schedule}
              onChange={(schedule) => set({ schedule })}
              options={(["MONTHLY", "YEARLY", "ONCE"] as const).map((v) => ({ value: v, label: SCHEDULE_LABEL[v] }))}
            />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label={s.schedule === "ONCE" ? "Bulan diterbitkan" : "Mulai ditagih"} hint={editing ? "Tidak bisa diubah" : undefined}>
              {(p) => <Input {...p} type="month" value={s.startPeriod} disabled={editing} onChange={(e) => set({ startPeriod: e.target.value })} />}
            </Field>
            {s.schedule === "YEARLY" && !editing && (
              <Field label="Bulan jatuh tempo">
                {(p) => (
                  <Select {...p} value={s.dueMonth} onChange={(e) => set({ dueMonth: Number(e.target.value) })}>
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {monthName(i + 1)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            {s.schedule !== "ONCE" && <DayInput value={s.dueDay} onChange={(dueDay) => set({ dueDay })} />}
            {s.schedule === "ONCE" && (
              <Field label="Batas bayar (opsional)">
                {(p) => <Input {...p} type="date" value={s.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />}
              </Field>
            )}
            {s.schedule !== "ONCE" && editing && (
              <Field label="Berhenti ditagih setelah" hint="Kosongkan bila terus berjalan">
                {(p) => <Input {...p} type="month" min={s.startPeriod} value={s.endPeriod} onChange={(e) => set({ endPeriod: e.target.value })} />}
              </Field>
            )}
          </div>
        </section>

        {!editing && (
          <section className="flex flex-col gap-3">
            <h3 className="m-0 border-b border-line pb-1 text-lg">Nominal</h3>
            <Segmented label="Dasar hitung" value={s.basis} onChange={(basis) => set({ basis })} options={BASIS_OPTIONS} />
            {s.basis === "PER_HOUSEHOLD" ? (
              <ComponentsEditor value={s.components} onChange={(components) => set({ components })} />
            ) : (
              <AmountsEditor value={s.amounts} onChange={(amounts) => set({ amounts })} />
            )}
          </section>
        )}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button loading={busy} disabled={s.name.trim().length < 3 || (!editing && !rateFilled(s.basis, s.amounts, s.components))} onClick={save}>
            {editing ? "Simpan perubahan" : "Buat iuran"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/** Nominal baru mulai bulan tertentu (iuran berulang), atau ganti nominal iuran sekali bayar yang belum disetor. */
export function RateDialog({ open, due, onClose }: { open: boolean; due: DueDetail; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const current = todayYmd().slice(0, 7);
  const [amounts, setAmounts] = useState(() => amountsStateFrom(due.currentRate));
  const [components, setComponents] = useState(() => componentsStateFrom(due.currentRate));
  const [effectiveFrom, setEffectiveFrom] = useState(addMonths(current, 1));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setAmounts(amountsStateFrom(due.currentRate));
      setComponents(componentsStateFrom(due.currentRate));
      setEffectiveFrom(addMonths(current, 1));
      setError(null);
    }
  }, [open, due, current]);
  const once = due.schedule === "ONCE";
  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/finance/dues/${due.id}/rates`, {
        method: "POST",
        body: { effectiveFrom: once ? due.startPeriod : effectiveFrom, ...rateBody(due.basis, amounts, components) },
      });
      toast.success("Nominal disimpan.");
      await qc.invalidateQueries({ queryKey: ["finance"] });
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal menyimpan nominal.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title={`Nominal baru · ${due.name}`} size="lg">
      <div className="flex flex-col gap-4">
        <ErrorBox error={error} />
        <span className="text-[13px] text-muted">
          {once
            ? "Nominal iuran sekali bayar hanya bisa diganti selama belum ada setoran."
            : "Berlaku mulai bulan yang dipilih. Tagihan periode sebelumnya tidak berubah."}
        </span>
        {!once && (
          <Field label="Berlaku mulai">
            {(p) => <Input {...p} type="month" min={current} value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} className="w-48" />}
          </Field>
        )}
        {due.basis === "PER_HOUSEHOLD" ? (
          <ComponentsEditor value={components} onChange={setComponents} />
        ) : (
          <AmountsEditor value={amounts} onChange={setAmounts} />
        )}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button loading={busy} disabled={!rateFilled(due.basis, amounts, components)} onClick={save}>
            Simpan nominal
          </Button>
        </div>
      </div>
    </Modal>
  );
}
