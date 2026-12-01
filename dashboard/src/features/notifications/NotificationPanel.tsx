import { useEffect, useId, useRef, type RefObject } from "react";
import { Link, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { StaffNotification, StaffNotificationList } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { EmptyState, ErrorState } from "@/components/ui/Page";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { staffNotificationPath, staffNotifLabel } from "./staffNotifications";

/** Panel ringkas dari lonceng topbar (5 item terbaru + tautan inbox penuh). */
export function NotificationPanel({ open, onClose, anchorRef }: { open: boolean; onClose: () => void; anchorRef: RefObject<HTMLElement | null> }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: ["me", "notifications", "panel"],
    queryFn: () => api<StaffNotificationList>("/me/notifications", { query: { page: 1, pageSize: 5 } }),
    enabled: open,
    refetchInterval: open ? 30_000 : false,
  });

  const markRead = useMutation({
    mutationFn: (ids?: string[]) =>
      api("/me/notifications/read", { method: "POST", body: ids?.length ? { ids } : {} }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["me", "notifications"] });
    },
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    panelRef.current?.querySelector<HTMLElement>("button, a")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;

  const openItem = (n: StaffNotification) => {
    if (!n.read) markRead.mutate([n.id]);
    onClose();
    navigate(staffNotificationPath(n));
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="absolute right-0 top-12 z-30 flex w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-lg"
    >
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant/30 px-4 py-3">
        <h2 id={titleId} className="m-0 flex items-center gap-2 text-sm font-bold">
          <Bell className="size-4 text-primary" aria-hidden />
          Notifikasi
          {typeof list.data?.meta.unread === "number" && list.data.meta.unread > 0 && (
            <span className="inline-flex items-center rounded-full bg-primary-fixed px-2.5 py-0.5 font-[family-name:var(--font-label)] text-[11px] font-semibold text-on-primary-fixed">
              {list.data.meta.unread}
            </span>
          )}
        </h2>
        {list.data && list.data.meta.unread > 0 && (
          <button
            type="button"
            className="text-[12px] font-bold text-primary underline-offset-2 hover:underline"
            disabled={markRead.isPending}
            onClick={() => markRead.mutate(undefined)}
          >
            Tandai dibaca
          </button>
        )}
      </div>
      <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
        {list.isPending && <div className="p-3"><ListSkeleton rows={3} label="Memuat…" /></div>}
        {list.isError && (
          <div className="p-3">
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          </div>
        )}
        {list.data?.data.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => openItem(n)}
            className={cn(
              "grid w-full grid-cols-[auto_minmax(0,1fr)] gap-2.5 border-b border-outline-variant/20 px-4 py-3 text-left last:border-0 hover:bg-surface-container-low",
              !n.read && "bg-primary-fixed/20",
            )}
          >
            <span className={cn("mt-1.5 size-2 rounded-full", n.read ? "bg-outline-variant" : "bg-primary")} aria-hidden />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className={cn("truncate text-[13px]", n.read ? "font-semibold" : "font-bold")}>{n.title}</span>
                <Badge tone="warm">{staffNotifLabel(n.type)}</Badge>
              </span>
              <span className="mt-0.5 line-clamp-2 text-[12px] text-on-surface-variant">{n.body}</span>
              <span className="mt-1 block text-[11px] text-outline">{formatDateTime(n.createdAt)}</span>
            </span>
          </button>
        ))}
        {list.data && list.data.data.length === 0 && (
          <div className="p-2">
            <EmptyState title="Belum ada notifikasi" />
          </div>
        )}
      </div>
      <Link
        to="/notifikasi"
        onClick={onClose}
        className="border-t border-outline-variant/30 px-4 py-3 text-center text-[13px] font-bold text-primary hover:bg-surface-container-low"
      >
        Lihat semua notifikasi
      </Link>
    </div>
  );
}
