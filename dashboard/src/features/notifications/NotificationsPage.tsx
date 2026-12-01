import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Bell } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { StaffNotification, StaffNotificationList } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageBody, PageHeader, Pagination } from "@/components/ui/Page";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { staffNotificationPath, staffNotifLabel } from "./staffNotifications";
import { useState } from "react";

const PAGE_SIZE = 20;

export function NotificationsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);

  const list = useQuery({
    queryKey: ["me", "notifications", "page", page],
    queryFn: () => api<StaffNotificationList>("/me/notifications", { query: { page, pageSize: PAGE_SIZE } }),
  });

  const markRead = useMutation({
    mutationFn: (ids?: string[]) =>
      api("/me/notifications/read", { method: "POST", body: ids?.length ? { ids } : {} }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["me", "notifications"] });
    },
  });

  const open = (n: StaffNotification) => {
    if (!n.read) markRead.mutate([n.id]);
    navigate(staffNotificationPath(n));
  };

  const unread = list.data?.meta.unread ?? 0;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Beranda", to: "/" }, { label: "Notifikasi" }]}
        title="Kotak notifikasi"
        aside={
          unread > 0 ? (
            <Button
              size="sm"
              variant="outline"
              disabled={markRead.isPending}
              onClick={() => markRead.mutate(undefined)}
            >
              Tandai semua dibaca
            </Button>
          ) : undefined
        }
      />
      <PageBody className="gap-4">
        <p className="m-0 max-w-2xl text-sm text-on-surface-variant">
          Reset password, pendaftaran warga, antrean surat, SOS, pengaduan, dan setoran RT yang perlu perhatian Anda.
        </p>
        {list.isPending && <ListSkeleton rows={6} aside label="Memuat notifikasi…" />}
        {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
        {list.data && list.data.data.length === 0 && (
          <EmptyState title="Belum ada notifikasi">
            Notifikasi baru akan muncul di sini dan di ringkasan Overview.
          </EmptyState>
        )}
        {list.data && list.data.data.length > 0 && (
          <section className="civic-card gap-0 overflow-hidden p-0">
            {list.data.data.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => open(n)}
                className={cn(
                  "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 border-b border-outline-variant/30 px-4 py-3.5 text-left last:border-0 hover:bg-surface-container-low sm:px-5",
                  !n.read && "bg-primary-fixed/25",
                )}
              >
                <span
                  className={cn("mt-1.5 size-2 flex-none rounded-full", n.read ? "bg-outline-variant" : "bg-primary")}
                  aria-hidden
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <Bell className="size-3.5 text-primary sm:hidden" aria-hidden />
                    <span className={cn("truncate text-sm", n.read ? "font-semibold" : "font-bold")}>{n.title}</span>
                    <Badge tone="warm">{staffNotifLabel(n.type)}</Badge>
                  </span>
                  <span className="line-clamp-2 text-[12.5px] text-on-surface-variant">{n.body}</span>
                </span>
                <span className="whitespace-nowrap text-[11px] text-on-surface-variant">{formatDateTime(n.createdAt)}</span>
              </button>
            ))}
            <div className="border-t border-outline-variant/30 px-4 py-3 sm:px-5">
              <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.meta.total} onChange={setPage} />
            </div>
          </section>
        )}
      </PageBody>
    </>
  );
}
