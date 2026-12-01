import { useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Copy, Phone, Plus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Paginated, RtSummary } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorState, PageBody, PageHeader, Segmented } from "@/components/ui/Page";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { GuardsTab } from "./GuardsTab";
import { ShiftDialog, type ShiftDraft } from "./ShiftDialog";
import {
  addDays,
  areaLabel,
  dayLabel,
  hasEnded,
  isoWib,
  isOnDuty,
  timeRange,
  weekLabel,
  weekStart,
  ymdWib,
  type CopyWeekResult,
  type Guard,
  type Shift,
} from "./types";

type Tab = "schedule" | "guards";
/** Daftar "sedang bertugas" & jadwal diperbarui berkala agar pergantian shift terlihat tanpa refresh. */
const REFRESH_MS = 60_000;

export function SecurityPage() {
  const [tab, setTab] = useState<Tab>("schedule");
  const guards = useQuery({ queryKey: ["security", "guards"], queryFn: () => api<Paginated<Guard>>("/security/guards", { query: { pageSize: 100 } }) });

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Kamtibmas" }]} title="Satpam & Jadwal Jaga" />
      <PageBody className="gap-5">
        <OnDutyCard />
        <Segmented
          label="Bagian"
          value={tab}
          onChange={setTab}
          options={[
            { value: "schedule", label: "Jadwal jaga" },
            { value: "guards", label: `Akun satpam${guards.data ? ` (${guards.data.meta.total})` : ""}` },
          ]}
        />
        {tab === "schedule" ? <ScheduleTab guards={guards.data?.data ?? []} /> : <GuardsTab list={guards} />}
      </PageBody>
    </>
  );
}

function OnDutyCard() {
  const onDuty = useQuery({
    queryKey: ["security", "on-duty"],
    queryFn: () => api<{ at: string; data: Shift[] }>("/security/on-duty"),
    refetchInterval: REFRESH_MS,
  });
  const rows = onDuty.data?.data ?? [];
  return (
    <section className="civic-card flex flex-col gap-2.5 px-5 py-4" aria-live="polite">
      <h2 className="m-0 text-[15px] font-bold">
        Bertugas sekarang{onDuty.data && <span className="font-normal text-on-surface-variant"> · {rows.length} satpam</span>}
      </h2>
      {onDuty.isPending && <RowsSkeleton columns="minmax(0,1fr) 140px" rows={1} label="Memuat…" />}
      {onDuty.isError && <ErrorState error={onDuty.error} onRetry={() => onDuty.refetch()} />}
      {onDuty.data && rows.length === 0 && <p className="m-0 text-sm text-on-surface-variant">Belum ada satpam yang bertugas.</p>}
      {rows.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0 text-sm">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold">{s.guard.name}</span>
              <span className="text-[12.5px] text-on-surface-variant">
                {timeRange(s)} · {areaLabel(s)}
              </span>
              <a href={`tel:${s.guard.phone}`} className="flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline">
                <Phone className="size-3.5" aria-hidden /> {s.guard.phone.replace(/^\+62/, "0")}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ScheduleTab({ guards }: { guards: Guard[] }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [start, setStart] = useState(() => weekStart(ymdWib(new Date())));
  const [draft, setDraft] = useState<ShiftDraft | null>(null);
  const [copying, setCopying] = useState(false);
  const [guardFilter, setGuardFilter] = useState("all");
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const today = ymdWib(new Date());

  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts") });
  const shifts = useQuery({
    queryKey: ["security", "shifts", start],
    queryFn: () => api<{ data: Shift[] }>("/security/shifts", { query: { from: isoWib(start), to: isoWib(addDays(start, 7)) } }),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });

  const visible = (shifts.data?.data ?? []).filter((s) => guardFilter === "all" || s.guard.id === guardFilter);
  // Tugas dikelompokkan pada hari mulainya (shift malam tampil di hari ia dimulai).
  const byDay = (ymd: string) => visible.filter((s) => ymdWib(s.startsAt) === ymd);
  const total = visible.length;
  const guardsWithout = guards.filter((g) => g.active && !(shifts.data?.data ?? []).some((s) => s.guard.id === g.id));

  const copyLastWeek = async () => {
    try {
      const res = await api<CopyWeekResult>("/security/shifts/copy-week", { method: "POST", body: { from: isoWib(addDays(start, -7)), to: isoWib(start) } });
      await qc.invalidateQueries({ queryKey: ["security"] });
      if (res.created === 0 && res.skipped.length === 0) toast.error("Minggu lalu tidak punya jadwal untuk disalin.");
      else if (res.skipped.length === 0) toast.success(`${res.created} tugas disalin dari minggu lalu. Satpam diberi tahu.`);
      else toast.success(`${res.created} tugas disalin, ${res.skipped.length} dilewati (${[...new Set(res.skipped.map((s) => s.reason.toLowerCase()))].join(", ")}).`);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menyalin jadwal.");
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" aria-label="Minggu sebelumnya" onClick={() => setStart(addDays(start, -7))}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-[170px] text-center text-sm font-bold">{weekLabel(start)}</span>
          <Button variant="outline" size="sm" aria-label="Minggu berikutnya" onClick={() => setStart(addDays(start, 7))}>
            <ChevronRight className="size-4" />
          </Button>
          {start !== weekStart(today) && (
            <Button variant="link" size="sm" onClick={() => setStart(weekStart(today))}>
              Minggu ini
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter satpam" value={guardFilter} onChange={(e) => setGuardFilter(e.target.value)} className="civic-select">
            <option value="all">Semua satpam</option>
            {guards.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <Button variant="outline" size="sm" onClick={() => setCopying(true)}>
            <Copy className="size-4" /> Salin minggu lalu
          </Button>
          <Button size="sm" onClick={() => setDraft({ kind: "create", date: days.includes(today) ? today : start })}>
            <Plus className="size-4" /> Tambah tugas
          </Button>
        </div>
      </div>

      {shifts.isError && <ErrorState error={shifts.error} onRetry={() => shifts.refetch()} />}
      {shifts.isPending && <RowsSkeleton columns="repeat(7, minmax(0,1fr))" rows={3} label="Memuat jadwal…" />}
      {shifts.data && (
        <>
          <p className="m-0 text-[13px] text-on-surface-variant">
            {total} tugas jaga minggu ini.
            {guardFilter === "all" && guardsWithout.length > 0 && ` Belum dijadwalkan: ${guardsWithout.map((g) => g.name).join(", ")}.`}
          </p>
          <div className={cn("grid grid-cols-1 gap-3 transition-opacity sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7", shifts.isPlaceholderData && "opacity-50")}>
            {days.map((ymd) => (
              <div key={ymd} className={cn("flex min-w-0 flex-col gap-2 rounded-xl border p-2.5", ymd === today ? "border-primary" : "border-outline-variant")}>
                <div className="flex items-center justify-between gap-1">
                  <span className={cn("whitespace-nowrap text-[13px] font-bold", ymd === today && "text-primary")}>{dayLabel(ymd)}</span>
                  <button
                    type="button"
                    aria-label={`Tambah tugas ${dayLabel(ymd)}`}
                    onClick={() => setDraft({ kind: "create", date: ymd })}
                    className="grid size-7 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
                {byDay(ymd).length === 0 && <span className="text-[12px] text-muted">Kosong</span>}
                {byDay(ymd).map((s) => (
                  <ShiftChip key={s.id} shift={s} onOpen={() => setDraft({ kind: "edit", shift: s })} />
                ))}
              </div>
            ))}
          </div>
        </>
      )}

      <ShiftDialog draft={draft} guards={guards} rts={rts.data?.data ?? []} onClose={() => setDraft(null)} />
      <ConfirmDialog open={copying} onClose={() => setCopying(false)} title="Salin jadwal minggu lalu?" confirmLabel="Salin jadwal" onConfirm={copyLastWeek}>
        Semua tugas {weekLabel(addDays(start, -7))} disalin ke {weekLabel(start)} dengan jam & RT yang sama. Tugas yang bentrok, sudah lewat, atau milik satpam
        nonaktif dilewati. Satpam menerima notifikasi jadwal barunya.
      </ConfirmDialog>
    </section>
  );
}

function ShiftChip({ shift: s, onOpen }: { shift: Shift; onOpen: () => void }) {
  const now = isOnDuty(s);
  const ended = hasEnded(s);
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex flex-col items-start gap-0.5 rounded-lg border px-2.5 py-2 text-left text-[12.5px] hover:bg-surface-container",
        now ? "border-primary bg-primary/5" : "border-outline-variant",
        ended && "opacity-60",
      )}
    >
      <span className="whitespace-nowrap font-mono font-semibold">{timeRange(s)}</span>
      <span className="font-semibold">
        {s.guard.name}
        {!s.guard.active && <span className="font-normal text-muted"> (nonaktif)</span>}
      </span>
      <span className="text-on-surface-variant">{areaLabel(s)}</span>
      {now && <Badge tone="done">Bertugas</Badge>}
    </button>
  );
}
