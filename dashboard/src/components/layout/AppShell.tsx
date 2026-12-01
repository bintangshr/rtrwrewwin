import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell, LogOut, Megaphone, Menu, Search, X } from "lucide-react";
import { useAuth, useMe } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { globalSearchPath } from "@/lib/globalSearch";
import { roleLabel } from "@/lib/format";
import type { Me, RtSummary, StaffNotificationList } from "@/lib/types";
import { RewwinLogo } from "@/components/brand/RewwinLogo";
import { EmergencyWatcher } from "@/features/emergencies/EmergencyWatcher";
import { NAV_GROUPS, visibleNav, visibleSettings, type NavItem } from "./nav";

const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function useWibClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const wib = new Date(now.getTime() + (now.getTimezoneOffset() + 7 * 60) * 60000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${DAYS[wib.getDay()]}, ${wib.getDate()} ${MONTHS[wib.getMonth()]} ${wib.getFullYear()}`,
    short: `${wib.getDate()} ${MONTHS[wib.getMonth()]} ${wib.getFullYear()}`,
    time: `${pad(wib.getHours())}:${pad(wib.getMinutes())}:${pad(wib.getSeconds())}`,
  };
}

export function AppShell() {
  const me = useMe();
  const location = useLocation();
  const inSettings = location.pathname.startsWith("/setting");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = drawerPanelRef.current;
    const focusables = () =>
      [...(panel?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? [])].filter(
        (el) => !el.hasAttribute("disabled") && el.offsetParent !== null,
      );
    focusables()[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setDrawerOpen(false);
        return;
      }
      if (e.key !== "Tab" || !panel) return;
      const list = focusables();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  return (
    <div className="flex min-h-screen bg-background text-on-surface">
      <a
        href="#isi-utama"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-on-primary"
      >
        Lewati ke isi utama
      </a>

      <Sidebar className="hidden lg:flex" />

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <button type="button" className="absolute inset-0 bg-on-surface/40" aria-label="Tutup menu" onClick={() => setDrawerOpen(false)} />
          <div ref={drawerPanelRef} role="dialog" aria-modal="true" aria-label="Menu navigasi" className="relative z-10 h-full w-max max-w-[85vw]">
            <Sidebar className="flex h-full shadow-lg" onClose={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col pb-[72px] lg:pl-72 lg:pb-0">
        <Topbar me={me} onMenu={() => setDrawerOpen(true)} />
        <EmergencyWatcher />
        {inSettings && <SettingsTabs />}
        <div className="flex min-w-0 flex-1">
          {inSettings && <SettingsNav />}
          <main id="isi-utama" className="mx-auto flex w-full min-w-0 max-w-[1440px] flex-1 flex-col px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </main>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}

function Sidebar({ className, onClose }: { className?: string; onClose?: () => void }) {
  const me = useMe();
  const items = visibleNav(me).filter((n) => n.module !== "settings");
  const settings = visibleNav(me).find((n) => n.module === "settings");

  const grouped = useMemo(() => {
    return NAV_GROUPS.map((g) => ({
      ...g,
      items: items.filter((n) => (n.group ?? "utama") === g.id),
    })).filter((g) => g.items.length > 0);
  }, [items]);

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 h-full w-72 flex-col justify-between overflow-y-auto bg-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.04)]",
        className,
      )}
    >
      <div className="p-6">
        <div className="flex items-center gap-3 border-b border-outline-variant/30 pb-5">
          <RewwinLogo className="size-11 rounded-full bg-white p-0.5 shadow-sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-bold tracking-tight text-primary">{me.rw?.name ?? "RW 08"} REWWIN</div>
            <div className="font-[family-name:var(--font-label)] text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
              Panel Pengurus & Admin
            </div>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="rounded-xl p-2 text-on-surface-variant hover:bg-surface-container" aria-label="Tutup">
              <X className="size-5" />
            </button>
          )}
        </div>

        <nav aria-label="Menu utama" className="mt-5 flex flex-col gap-1">
          {grouped.map((g) => (
            <div key={g.id}>
              <div className="px-2 pb-1 pt-3 font-[family-name:var(--font-label)] text-[11px] font-semibold uppercase tracking-wider text-outline first:pt-0">
                {g.label}
              </div>
              {g.items.map((n) => (
                <SideLink key={n.to} item={n} />
              ))}
            </div>
          ))}
          {settings && (
            <div>
              <div className="px-2 pb-1 pt-3 font-[family-name:var(--font-label)] text-[11px] font-semibold uppercase tracking-wider text-outline">
                Pengaturan
              </div>
              <SideLink item={settings} />
            </div>
          )}
        </nav>
      </div>

      <div className="border-t border-outline-variant/30 bg-surface-container-low/50 p-5">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-full bg-primary-fixed text-sm font-bold text-on-primary-fixed">
            {me.name.trim().charAt(0).toUpperCase() || "P"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-[family-name:var(--font-label)] text-sm font-semibold text-on-surface">{me.name}</div>
            <div className="flex items-center gap-1 truncate font-[family-name:var(--font-label)] text-[11px] text-on-surface-variant">
              <span className="inline-block size-1.5 rounded-full bg-tertiary-container" aria-hidden />
              {roleLabel(me)}
            </div>
          </div>
        </div>
        <div className="mt-3 rounded-xl bg-surface-container-lowest px-3 py-2 font-[family-name:var(--font-label)] text-[11px] text-on-surface-variant shadow-sm">
          Sistem Operasional V2.4 · Arikaiva
        </div>
      </div>
    </aside>
  );
}

function SoonTag() {
  return <span className="rounded-full bg-surface-container px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none tracking-wide text-outline">segera</span>;
}

function SideLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      title={item.demo ? `${item.label} (segera)` : item.label}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 font-[family-name:var(--font-label)] text-sm font-semibold transition-all",
          isActive
            ? "bg-primary text-on-primary shadow-sm"
            : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface",
        )
      }
    >
      <item.icon className="size-5 shrink-0 opacity-90" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.demo && <SoonTag />}
    </NavLink>
  );
}

const BOTTOM_PRIMARY = new Set(["dashboard", "emergencies", "security", "letters", "complaints", "households", "settings"]);

function BottomNav() {
  const me = useMe();
  const items = visibleNav(me).filter((n) => n.module !== null && BOTTOM_PRIMARY.has(n.module));
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-[7] flex overflow-x-auto border-t border-outline-variant/40 bg-surface-container-lowest pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(0,0,0,0.04)] lg:hidden"
    >
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === "/"}
          className={({ isActive }) =>
            cn(
              "flex min-h-[64px] min-w-[72px] flex-1 flex-col items-center justify-center gap-1 px-1",
              isActive ? "text-primary" : "text-on-surface-variant",
            )
          }
        >
          <n.icon className="size-[18px] opacity-90" aria-hidden />
          <span className="text-center text-[11px] font-semibold leading-[1.15]">{n.short}</span>
          {n.demo && <SoonTag />}
        </NavLink>
      ))}
    </nav>
  );
}

function SettingsTabs() {
  const me = useMe();
  return (
    <nav aria-label="Menu pengaturan" className="flex overflow-x-auto border-b border-outline-variant/40 bg-surface-container-lowest xl:hidden">
      {visibleSettings(me).map((s) => (
        <NavLink
          key={s.to}
          to={s.to}
          className={({ isActive }) =>
            cn(
              "flex flex-none items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm",
              isActive ? "border-primary font-bold text-primary" : "border-transparent font-medium text-on-surface-variant hover:bg-surface-container",
            )
          }
        >
          <s.icon className="size-4" aria-hidden />
          {s.label}
          {s.demo && <SoonTag />}
        </NavLink>
      ))}
    </nav>
  );
}

function SettingsNav() {
  const me = useMe();
  return (
    <aside className="sticky top-16 z-[5] hidden h-[calc(100vh-4rem)] w-[14.5rem] flex-none flex-col border-r border-outline-variant/30 bg-surface-container-low/40 xl:flex">
      <div className="px-5 pb-3 pt-5">
        <span className="text-lg font-bold text-on-surface">Pengaturan</span>
      </div>
      <nav aria-label="Menu pengaturan" className="flex flex-col gap-0.5 px-2 py-2">
        {visibleSettings(me).map((s) => (
          <NavLink
            key={s.to}
            to={s.to}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm",
                isActive ? "bg-primary font-bold text-on-primary" : "font-medium text-on-surface-variant hover:bg-surface-container",
              )
            }
          >
            <s.icon className="size-[17px]" aria-hidden />
            <span>{s.label}</span>
            {s.demo && <SoonTag />}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

function Topbar({ me, onMenu }: { me: Me; onMenu: () => void }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const clock = useWibClock();
  const [query, setQuery] = useState("");
  const [mobileSearch, setMobileSearch] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts") });
  const notifMeta = useQuery({
    queryKey: ["me", "notifications", "badge"],
    queryFn: () => api<StaffNotificationList>("/me/notifications", { query: { page: 1, pageSize: 1 } }),
    refetchInterval: 30_000,
    select: (r) => r.meta.unread,
  });
  const unread = notifMeta.data ?? 0;
  const area = me.role === "RW_ADMIN" ? `${rts.data?.data.length ?? "–"} RT` : (me.rt?.code ?? "");
  const canAnnounce = me.modules.includes("announcements");

  useEffect(() => {
    if (mobileSearch) searchInputRef.current?.focus();
  }, [mobileSearch]);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(globalSearchPath(query, me));
    setMobileSearch(false);
  };

  const openNotifSection = () => {
    if (location.pathname === "/") {
      document.getElementById("notif-terkini")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      navigate("/", { state: { scrollToNotif: true } });
    }
  };

  return (
    <header className="sticky top-0 z-[5] flex h-16 items-center justify-between gap-4 border-b border-outline-variant/30 bg-surface-container-lowest/90 px-4 backdrop-blur-xl md:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          onClick={onMenu}
          className="grid size-10 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container lg:hidden"
          aria-label="Buka menu"
        >
          <Menu className="size-5" />
        </button>
        <form onSubmit={submitSearch} className={cn("relative max-w-xl flex-1", mobileSearch ? "block" : "hidden md:block")}>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-outline" aria-hidden />
          <input
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NIK, nama warga, no. registrasi surat…"
            className="h-11 w-full rounded-xl border-0 bg-surface-container-low pl-10 pr-4 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Cari warga, surat, atau pengaduan"
          />
        </form>
        {!mobileSearch && (
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container md:hidden"
            aria-label="Buka pencarian"
            onClick={() => setMobileSearch(true)}
          >
            <Search className="size-5" />
          </button>
        )}
        {mobileSearch && (
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container md:hidden"
            aria-label="Tutup pencarian"
            onClick={() => setMobileSearch(false)}
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      <div className={cn("flex items-center gap-2 md:gap-3", mobileSearch && "hidden md:flex")}>
        <div className="hidden items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1.5 font-[family-name:var(--font-label)] text-xs text-on-surface-variant xl:flex">
          <span>{clock.short}</span>
          <span className="text-outline-variant">·</span>
          <span className="font-mono">{clock.time}</span>
          <span>WIB</span>
          {area && (
            <>
              <span className="text-outline-variant">·</span>
              <span>{area}</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={openNotifSection}
          className="relative grid size-10 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          aria-label={unread > 0 ? `${unread} notifikasi belum dibaca` : "Notifikasi"}
          title="Notifikasi terkini"
        >
          <Bell className="size-5" aria-hidden />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-secondary px-1 font-[family-name:var(--font-label)] text-[10px] font-bold text-on-secondary">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
        {canAnnounce && (
          <Link
            to="/pengumuman"
            className="hidden h-10 items-center gap-1.5 rounded-full bg-primary px-4 font-[family-name:var(--font-label)] text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary-container sm:inline-flex"
          >
            <Megaphone className="size-4" aria-hidden />
            <span className="hidden md:inline">Pengumuman</span>
          </Link>
        )}
        <div className="hidden min-w-0 flex-col items-end sm:flex">
          <span className="max-w-[10rem] truncate text-sm font-semibold">{me.name}</span>
          <span className="max-w-[10rem] truncate text-xs text-on-surface-variant">{roleLabel(me)}</span>
        </div>
        <button
          type="button"
          title="Keluar"
          aria-label="Keluar"
          onClick={async () => {
            await logout();
            navigate("/login", { replace: true });
          }}
          className="grid size-10 place-items-center rounded-full text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </header>
  );
}
