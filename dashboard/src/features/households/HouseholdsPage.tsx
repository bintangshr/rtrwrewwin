import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Plus } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import type { HouseholdListItem, Paginated, RtSummary } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { EmptyState, ErrorState, PageBody, PageHeader, Pagination, Segmented, StatStrip } from "@/components/ui/Page";
import { RowsSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { Table, Td, Th, Tr } from "@/components/ui/Table";
import { ImportHouseholdsDialog } from "./ImportHouseholdsDialog";
import { RegistrationsPanel } from "./RegistrationActions";
import { ResetRequestsPanel } from "./ResetRequestsPanel";
import { canManageHouseholds, RESIDENCE_LABEL } from "./shared";
import { useUrlState } from "@/lib/useUrlState";

/** Kerangka angka ringkasan selama data dimuat. */
const statSkeleton = <Skeleton className="h-9 w-16" />;

const PAGE_SIZE = 20;

/** Tunda nilai pencarian agar tidak memanggil API di setiap ketikan. */
function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const count = (query: Record<string, string | undefined>) =>
  api<Paginated<HouseholdListItem>>("/households", { query: { ...query, pageSize: 1 } }).then((r) => r.meta.total);

export function HouseholdsPage() {
  const me = useMe();
  const navigate = useNavigate();
  const isRw = me.role === "RW_ADMIN";
  const [rtId, setRtId] = useUrlState<string>("rt", "all");
  const [status, setStatus] = useUrlState<"ACTIVE" | "MOVED">("status", "ACTIVE", ["ACTIVE", "MOVED"]);
  const [urlSearch, setUrlSearch] = useUrlState<string>("q", "");
  const [q, setQ] = useState(urlSearch);
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useState(false);
  const search = useDebounced(q.trim());
  useEffect(() => {
    if (search !== urlSearch) setUrlSearch(search);
  }, [search]);

  useEffect(() => setPage(1), [rtId, status, search]);

  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts"), enabled: isRw });
  const scope = isRw && rtId !== "all" ? { rtId } : {};
  const list = useQuery({
    queryKey: ["households", { rtId, status, search, page }],
    queryFn: () => api<Paginated<HouseholdListItem>>("/households", { query: { ...scope, status, q: search, page, pageSize: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
  const stats = useQuery({
    queryKey: ["households", "stats", rtId],
    queryFn: async () => {
      const [active, notActivated, incomplete, moved] = await Promise.all([
        count({ ...scope, status: "ACTIVE" }),
        count({ ...scope, status: "ACTIVE", activated: "false" }),
        count({ ...scope, status: "ACTIVE", complete: "false" }),
        count({ ...scope, status: "MOVED" }),
      ]);
      return { active, notActivated, incomplete, moved };
    },
  });

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Master Data Warga" }]} title="Master Data Warga" />
      <PageBody className="gap-5">
        <RegistrationsPanel />
        <ResetRequestsPanel />
        <StatStrip
          stats={[
            {
              label: "Kepala keluarga",
              value: stats.isPending ? statSkeleton : (stats.data?.active ?? "–"),
              note: isRw && rtId === "all" ? "seluruh RT" : "terdaftar aktif",
            },
            {
              label: "Belum daftar aplikasi",
              value: stats.isPending ? statSkeleton : (stats.data?.notActivated ?? "–"),
              note: "belum daftar di aplikasi",
            },
            {
              label: "Data belum lengkap",
              value: stats.isPending ? statSkeleton : (stats.data?.incomplete ?? "–"),
              note: "menunggu dilengkapi warga",
              accent: Boolean(stats.data?.incomplete),
            },
            { label: "Pindah", value: stats.isPending ? statSkeleton : (stats.data?.moved ?? "–"), note: "diarsipkan" },
          ]}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {isRw && (
              <Segmented
                label="Filter RT"
                value={rtId}
                onChange={setRtId}
                options={[{ value: "all", label: "Semua" }, ...(rts.data?.data ?? []).map((r) => ({ value: r.id, label: r.code }))]}
              />
            )}
            <Segmented
              label="Status"
              value={status}
              onChange={setStatus}
              options={[
                { value: "ACTIVE", label: "Aktif" },
                { value: "MOVED", label: "Pindah" },
              ]}
            />
          </div>
          <div className="flex gap-2">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama / No. rumah / NIK"
              aria-label="Cari warga"
              className="w-[240px] bg-surface"
            />
            {canManageHouseholds(me) && (
              <>
                <Button variant="outline" className="whitespace-nowrap" onClick={() => setImporting(true)}>
                  <FileSpreadsheet className="size-4" /> Import Excel
                </Button>
                <Button className="whitespace-nowrap" onClick={() => navigate("/warga/daftar")}>
                  <Plus className="size-4" /> Daftarkan warga
                </Button>
              </>
            )}
          </div>
        </div>

        {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.isPending && (
          <RowsSkeleton
            columns={isRw ? "minmax(0,1.3fr) 150px 60px 60px 80px 120px 110px" : "minmax(0,1.3fr) 150px 60px 80px 120px 110px"}
            rows={8}
            label="Memuat data warga…"
          />
        )}
        {list.data && !list.isPlaceholderData && list.data.data.length === 0 && (
          <EmptyState title={search ? "Tidak ada warga yang cocok" : "Belum ada data warga"}>
            {canManageHouseholds(me) && !search && "Klik “Import Excel” atau “Daftarkan warga” untuk menambahkan kepala keluarga."}
          </EmptyState>
        )}
        {list.data && list.data.data.length > 0 && (
          <>
            <Table framed>
              <thead>
                <tr>
                  <Th>Kepala keluarga</Th>
                  <Th>NIK</Th>
                  {isRw && <Th>RT</Th>}
                  <Th>No.</Th>
                  <Th>Anggota</Th>
                  <Th>Status tinggal</Th>
                  <Th>Data</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((h) => (
                  <Tr key={h.id} onClick={() => navigate(`/warga/${h.id}`)}>
                    <Td>
                      <span className="font-semibold">{h.headName}</span>
                      {h.status === "ACTIVE" && !h.account && <span className="block text-[12px] text-muted">belum daftar aplikasi</span>}
                      {h.status === "ACTIVE" && h.account?.approval === "PENDING" && (
                        <span className="block text-[12px] text-secondary">akun menunggu persetujuan</span>
                      )}
                      {h.status === "ACTIVE" && h.account?.mustChangePassword && <span className="block text-[12px] text-muted">akun belum dipakai</span>}
                    </Td>
                    <Td className="font-mono text-xs text-muted">{h.nikMasked}</Td>
                    {isRw && <Td className="font-bold">{h.rt.code}</Td>}
                    <Td>{h.houseNo ?? "–"}</Td>
                    <Td>{h.memberCount} jiwa</Td>
                    <Td>{h.residenceStatus ? RESIDENCE_LABEL[h.residenceStatus] : "–"}</Td>
                    <Td>{h.status === "MOVED" ? <Badge>Pindah</Badge> : <Badge>{h.completeness.complete ? "Lengkap" : "Belum lengkap"}</Badge>}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.meta.total} onChange={setPage} />
          </>
        )}
      </PageBody>
      <ImportHouseholdsDialog open={importing} onClose={() => setImporting(false)} />
    </>
  );
}
