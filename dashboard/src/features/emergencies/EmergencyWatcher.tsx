import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Siren } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import { emergencyPlace, senderName, type Emergency, type EmergencyList } from "./types";

// Pantau peringatan darurat aktif di semua halaman dashboard: notifikasi browser untuk peringatan baru
// (juga saat tab dashboard ada di latar belakang, bukan saat ditutup) dan banner selama masih ada yang aktif.

const POLL_MS = 15_000;
const DISMISS_KEY = "kabar-rw:notif-prompt-dismissed";

const notifSupported = () => typeof window !== "undefined" && "Notification" in window && window.isSecureContext;

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function notify(e: Emergency, onOpen: () => void) {
  const address = emergencyPlace(e);
  const body = [e.message, [senderName(e.sender), e.sender.title ? null : e.sender.rt, address].filter(Boolean).join(" · ")].filter(Boolean).join(" · ");
  try {
    const n = new Notification(`DARURAT: ${e.categoryLabel}`, { body, tag: `darurat-${e.id}`, requireInteraction: true });
    n.onclick = () => {
      window.focus();
      onOpen();
      n.close();
    };
  } catch {
    // Beberapa browser (mis. Android) hanya mengizinkan notifikasi lewat service worker; banner tetap tampil.
  }
}

export function EmergencyWatcher() {
  const me = useMe();
  const enabled = me.modules.includes("emergencies");
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const seen = useRef<Set<string> | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() => (notifSupported() ? Notification.permission : "unsupported"));
  const [dismissed, setDismissed] = useState(readDismissed);

  const active = useQuery({
    queryKey: ["emergencies", "watch"],
    queryFn: () => api<EmergencyList>("/emergencies", { query: { status: "ACTIVE", pageSize: 50 } }),
    enabled,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    const rows = active.data?.data;
    if (!rows) return;
    // Muat pertama: catat yang sudah aktif tanpa notifikasi (banner sudah memberi tahu).
    if (!seen.current) {
      seen.current = new Set(rows.map((r) => r.id));
      return;
    }
    const fresh = rows.filter((r) => !seen.current!.has(r.id));
    if (!fresh.length) return;
    fresh.forEach((r) => seen.current!.add(r.id));
    qc.invalidateQueries({ queryKey: ["emergencies"], predicate: (q) => q.queryKey[1] !== "watch" });
    if (notifSupported() && Notification.permission === "granted") {
      fresh.forEach((r) => notify(r, () => navigate("/darurat")));
    }
  }, [active.data, navigate, qc]);

  if (!enabled) return null;
  const count = active.data?.meta.active ?? 0;
  const onPage = location.pathname.startsWith("/darurat");
  const askPermission = permission === "default" && !dismissed;

  const enable = async () => {
    const result = await Notification.requestPermission();
    setPermission(result);
  };
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Tanpa penyimpanan, ajakan tampil lagi saat halaman dimuat ulang.
    }
  };

  if (!(count > 0 && !onPage) && !askPermission) return null;
  return (
    <div className="flex flex-col">
      {count > 0 && !onPage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-secondary bg-secondary-fixed px-4 md:px-8 py-2.5 text-sm font-semibold text-on-secondary-fixed"
        >
          <span className="flex items-center gap-2">
            <Siren className="size-4 flex-none" aria-hidden />
            {count} peringatan darurat aktif
          </span>
          <Link to="/darurat" className="font-bold underline underline-offset-2">
            Lihat & tangani →
          </Link>
        </div>
      )}
      {askPermission && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 md:px-8 py-2 text-[13px]">
          <span>
            Aktifkan notifikasi browser agar peringatan darurat warga langsung muncul selama dashboard terbuka, termasuk saat tab lain sedang dipakai.
          </span>
          <span className="flex gap-3">
            <button type="button" onClick={enable} className="font-bold text-secondary hover:text-on-secondary-fixed">
              Aktifkan
            </button>
            <button type="button" onClick={dismiss} className="text-muted hover:text-ink">
              Nanti
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
