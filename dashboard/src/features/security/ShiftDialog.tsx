import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/api";
import type { RtSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { addDays, areaLabel, dayLabel, hasEnded, isoWib, timeInputWib, timeRange, ymdWib, type Guard, type Shift } from "./types";

export type ShiftDraft = { kind: "create"; date: string } | { kind: "edit"; shift: Shift };

/** Tambah / ubah satu tugas jaga. Jam selesai ≤ jam mulai berarti selesai keesokan harinya (shift malam). */
export function ShiftDialog({ draft, guards, rts, onClose }: { draft: ShiftDraft | null; guards: Guard[]; rts: RtSummary[]; onClose: () => void }) {
  const title = draft?.kind === "edit" ? (hasEnded(draft.shift) ? "Riwayat tugas jaga" : "Ubah tugas jaga") : "Tambah tugas jaga";
  return (
    <Modal open={draft !== null} onClose={onClose} title={title}>
      {draft && <ShiftForm key={draft.kind === "edit" ? draft.shift.id : draft.date} draft={draft} guards={guards} rts={rts} onClose={onClose} />}
    </Modal>
  );
}

function ShiftForm({ draft, guards, rts, onClose }: { draft: ShiftDraft; guards: Guard[]; rts: RtSummary[]; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const editing = draft.kind === "edit" ? draft.shift : null;
  const readOnly = editing ? hasEnded(editing) : false;

  const [guardId, setGuardId] = useState(editing?.guard.id ?? "");
  const [date, setDate] = useState(editing ? ymdWib(editing.startsAt) : draft.kind === "create" ? draft.date : "");
  const [start, setStart] = useState(editing ? timeInputWib(editing.startsAt) : "07:00");
  const [end, setEnd] = useState(editing ? timeInputWib(editing.endsAt) : "19:00");
  const [allRts, setAllRts] = useState(editing?.allRts ?? false);
  const [rtIds, setRtIds] = useState<string[]>(editing?.rts.map((r) => r.id) ?? []);
  const [note, setNote] = useState(editing?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);

  const overnight = Boolean(start && end && end <= start);
  const endDate = overnight ? addDays(date, 1) : date;
  // Satpam nonaktif tetap tampil bila sudah terpasang di tugas ini.
  const options = guards.filter((g) => g.active || g.id === editing?.guard.id);
  const done = () => qc.invalidateQueries({ queryKey: ["security"] });

  const save = async () => {
    setError(null);
    if (!guardId) return setError("Pilih satpam.");
    if (!date || !start || !end) return setError("Isi tanggal, jam mulai, dan jam selesai.");
    if (!allRts && rtIds.length === 0) return setError("Pilih RT yang dijaga, atau aktifkan semua RT.");
    const body = { guardId, startsAt: isoWib(date, start), endsAt: isoWib(endDate, end), allRts, rtIds: allRts ? [] : rtIds, note: note.trim() || undefined };
    setBusy("save");
    try {
      if (editing) {
        await api(`/security/shifts/${editing.id}`, { method: "PATCH", body: { ...body, note: note.trim() || null } });
        toast.success("Tugas jaga diperbarui. Satpam diberi tahu.");
      } else {
        await api("/security/shifts", { method: "POST", body });
        toast.success("Tugas jaga ditambahkan. Satpam diberi tahu.");
      }
      await done();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal menyimpan.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!editing) return;
    setBusy("delete");
    try {
      await api(`/security/shifts/${editing.id}`, { method: "DELETE" });
      toast.success("Tugas jaga dibatalkan. Satpam diberi tahu.");
      await done();
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal membatalkan.");
    } finally {
      setBusy(null);
    }
  };

  if (readOnly && editing) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p className="m-0 text-muted">Tugas yang sudah selesai disimpan sebagai riwayat dan tidak bisa diubah.</p>
        <dl className="m-0 grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2">
          <dt className="text-muted">Satpam</dt>
          <dd className="m-0 font-semibold">{editing.guard.name}</dd>
          <dt className="text-muted">Waktu</dt>
          <dd className="m-0">
            {dayLabel(ymdWib(editing.startsAt))}, {timeRange(editing)}
          </dd>
          <dt className="text-muted">Wilayah</dt>
          <dd className="m-0">{areaLabel(editing)}</dd>
          {editing.note && (
            <>
              <dt className="text-muted">Catatan</dt>
              <dd className="m-0">{editing.note}</dd>
            </>
          )}
        </dl>
        <div className="flex justify-end border-t border-line pt-4">
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {error && (
        <div role="alert" className="civic-callout civic-callout-urgent text-sm">
          {error}
        </div>
      )}
      <Field label="Satpam" required hint={options.length === 0 ? "Belum ada akun satpam aktif. Tambahkan di tab Akun satpam." : undefined}>
        {(p) => (
          <Select {...p} value={guardId} onChange={(e) => setGuardId(e.target.value)}>
            <option value="">Pilih satpam…</option>
            {options.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.active ? "" : " (nonaktif)"}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Field label="Tanggal mulai" required>
          {(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
        </Field>
        <Field label="Jam mulai (WIB)" required>
          {(p) => <Input {...p} type="time" value={start} onChange={(e) => setStart(e.target.value)} />}
        </Field>
        <Field label="Jam selesai (WIB)" required hint={overnight && date ? `Selesai ${dayLabel(endDate)}` : undefined}>
          {(p) => <Input {...p} type="time" value={end} onChange={(e) => setEnd(e.target.value)} />}
        </Field>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span className="font-[family-name:var(--font-label)] text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-variant">
            Wilayah jaga <span className="text-secondary">*</span>
          </span>
          <label className="flex items-center gap-2 text-[13px] font-semibold">
            Semua RT
            <Switch checked={allRts} onChange={setAllRts} label="Jaga semua RT" />
          </label>
        </div>
        {!allRts && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="RT yang dijaga">
            {rts.map((rt) => {
              const on = rtIds.includes(rt.id);
              return (
                <button
                  key={rt.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setRtIds((ids) => (on ? ids.filter((x) => x !== rt.id) : [...ids, rt.id]))}
                  className={cn(
                    "min-h-9 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                    on ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-lowest hover:bg-surface-container",
                  )}
                >
                  {rt.code}
                </button>
              );
            })}
          </div>
        )}
        <span className="text-[12.5px] text-on-surface-variant">Satpam yang bertugas tampil di aplikasi warga RT ini, lengkap dengan No. HP-nya.</span>
      </div>
      <Field label="Catatan (opsional)" hint="Hanya terlihat pengurus, mis. pos gerbang depan.">
        {(p) => <Textarea {...p} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />}
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        {editing ? (
          <Button variant="danger" onClick={remove} loading={busy === "delete"} disabled={busy !== null}>
            Batalkan tugas
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" loading={busy === "save"} disabled={busy !== null}>
            {editing ? "Simpan perubahan" : "Tambah tugas"}
          </Button>
        </div>
      </div>
    </form>
  );
}
