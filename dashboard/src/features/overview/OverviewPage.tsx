import { useEffect, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, FileCheck2, Megaphone, MessageSquareWarning, Network, Shield, Siren, TrendingUp, Users, Wallet } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { FEATURES } from "@/lib/features";
import { formatDateTime, roleLabel, rupiah } from "@/lib/format";
import type {
  AnnouncementList,
  ComplaintList,
  FinanceSummary,
  HouseholdListItem,
  LetterListItem,
  Paginated,
  StaffNotification,
  StaffNotificationList,
} from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, PageBody, SectionHeader } from "@/components/ui/Page";
import { ListSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { STATUS_LABEL as COMPLAINT_STATUS, STATUS_TONE as COMPLAINT_TONE } from "@/features/complaints/labels";
import { staffNotificationPath, staffNotifLabel } from "@/features/notifications/staffNotifications";

const link = "border-0 bg-transparent p-0 text-[13px] font-bold text-primary underline-offset-2 hover:underline";
const card = "civic-card gap-0 p-4 md:p-5";
const heroCard = "civic-card-hero gap-0 p-5 md:p-6 lg:col-span-2";

export function OverviewPage() {
  const me = useMe();
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const isRw = me.role === "RW_ADMIN";
  const myRt = me.rt?.code;

  useEffect(() => {
    const state = location.state as { scrollToNotif?: boolean } | null;
    if (!state?.scrollToNotif) return;
    requestAnimationFrame(() => {
      document.getElementById("notif-terkini")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    navigate(".", { replace: true, state: {} });
  }, [location.state, navigate]);

  const canHouseholds = me.modules.includes("households");
  const canAnnouncements = me.modules.includes("announcements");
  const canRwFinance = isRw && me.modules.includes("finance");
  const finance = useQuery({ queryKey: ["finance", "summary"], queryFn: () => api<FinanceSummary>("/finance/summary"), enabled: canRwFinance });
  const fin = finance.data;
  const households = useQuery({
    queryKey: ["households", "count"],
    enabled: canHouseholds,
    queryFn: () => api<Paginated<HouseholdListItem>>("/households", { query: { pageSize: 1 } }).then((r) => r.meta.total),
  });

  const canComplaints = me.modules.includes("complaints");
  const complaintList = useQuery({
    queryKey: ["complaints", "overview"],
    queryFn: () => api<ComplaintList>("/complaints", { query: { pageSize: 5 } }),
    enabled: canComplaints,
  });
  const complaints = complaintList.data?.data ?? [];
  const announcements = useQuery({
    queryKey: ["announcements", "overview"],
    queryFn: () => api<AnnouncementList>("/announcements", { query: { pageSize: 4 } }),
    enabled: canAnnouncements,
  });
  const complaintCounts = complaintList.data?.meta.counts;
  const canLetters = me.modules.includes("letters");
  const pending = useQuery({
    queryKey: ["letters", "overview"],
    queryFn: () => api<Paginated<LetterListItem> & { meta: { waitingForMe: number } }>("/letters", { query: { mine: true, pageSize: 4 } }),
    enabled: canLetters,
  });
  const letters = pending.data?.data ?? [];
  const lettersHero = letters.length > 0;
  const loadingValue = <Skeleton className="h-9 w-20" />;

  // Inbox pengurus (sama endpoint mobile): reset password, daftar warga, surat, SOS, setoran, dll.
  const notifs = useQuery({
    queryKey: ["me", "notifications", "overview"],
    queryFn: () => api<StaffNotificationList>("/me/notifications", { query: { page: 1, pageSize: 8 } }),
    refetchInterval: 30_000,
  });
  const markRead = useMutation({
    mutationFn: (ids?: string[]) =>
      api("/me/notifications/read", { method: "POST", body: ids?.length ? { ids } : {} }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["me", "notifications"] });
    },
  });

  const openNotif = (n: StaffNotification) => {
    if (!n.read) markRead.mutate([n.id]);
    navigate(staffNotificationPath(n));
  };

  const canFinance = me.modules.includes("finance");
  const canEmergencies = me.modules.includes("emergencies");
  const shortcutCards = [
    ...(canLetters ? [{ to: "/surat", label: "Approval Surat", icon: FileCheck2, tone: "bg-primary-fixed text-primary" }] : []),
    ...(canFinance
      ? [
          {
            to: "/keuangan",
            label: isRw ? "Rekap Billing RT" : "Tagihan dari RW",
            icon: Wallet,
            tone: "bg-tertiary-fixed/40 text-tertiary-container",
          },
        ]
      : []),
    ...(canEmergencies ? [{ to: "/darurat", label: "Komando SOS", icon: Siren, tone: "bg-secondary-fixed text-secondary" }] : []),
    ...(FEATURES.cctv ? [{ to: "/cctv", label: "CCTV Posko", icon: Shield, tone: "bg-primary-fixed text-primary" }] : []),
    ...(canComplaints ? [{ to: "/pengaduan", label: "Moderasi Laporan", icon: MessageSquareWarning, tone: "bg-primary-fixed text-primary" }] : []),
    ...(canAnnouncements ? [{ to: "/pengumuman", label: "Warta Edaran", icon: Megaphone, tone: "bg-primary-fixed text-primary" }] : []),
    ...(canHouseholds ? [{ to: "/warga", label: "Master Warga", icon: Users, tone: "bg-tertiary-fixed/40 text-tertiary-container" }] : []),
    { to: "/tata-kelola", label: "Matriks peran", icon: Network, tone: "bg-primary-fixed text-primary" },
  ];

  const failed = [finance, households, complaintList, announcements, pending, notifs].filter((q) => q.isError);
  const finValue = (render: (f: FinanceSummary) => ReactNode) => (fin ? render(fin) : finance.isError ? "–" : loadingValue);

  const kpiCards = [
    ...(canRwFinance
      ? [
          {
            label: "Saldo kas RW",
            value: finValue((f) => <span className="text-[1.65rem] md:text-3xl">{rupiah(f.balance)}</span>),
            note: fin ? `${fin.deposits.rts} RT · ${fin.deposits.inArrears ? `${fin.deposits.inArrears} menunggak` : "setoran lancar"}` : "Periode berjalan",
            icon: Wallet,
            tint: "bg-primary-fixed text-primary",
            onClick: () => navigate("/keuangan?tab=kas"),
          },
        ]
      : []),
    ...(canLetters
      ? [
          {
            label: "Antrean verifikasi surat",
            value: pending.isLoading ? loadingValue : (pending.data?.meta.waitingForMe ?? "–"),
            note: isRw ? "Sudah TTD Ketua RT" : "Perlu tanda tangan Anda",
            icon: FileCheck2,
            tint: "bg-secondary-fixed text-secondary",
            accent: Boolean(pending.data?.meta.waitingForMe),
            onClick: () => navigate("/surat"),
          },
        ]
      : []),
    ...(canHouseholds
      ? [
          {
            label: isRw ? "KK terdaftar" : "KK di RT ini",
            value: households.isLoading ? loadingValue : (households.data ?? "–"),
            note: "terdaftar aktif",
            icon: Users,
            tint: "bg-tertiary-fixed/50 text-tertiary-container",
            onClick: () => navigate("/warga"),
          },
        ]
      : []),
    ...(canComplaints
      ? [
          {
            label: "Pengaduan terkirim",
            value: complaintList.isLoading ? loadingValue : (complaintCounts?.NEW ?? "–"),
            note: `${complaintCounts?.IN_PROGRESS ?? 0} sedang diproses · status “Terkirim”`,
            icon: MessageSquareWarning,
            tint: "bg-primary-fixed text-primary",
            accent: Boolean(complaintCounts?.NEW),
            onClick: () => navigate("/pengaduan"),
          },
        ]
      : []),
  ];

  return (
    <>
      {/* Welcome bar (Stitch executive dashboard) */}
      <div className="mb-2 flex flex-col justify-between gap-6 xl:flex-row xl:items-center">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="inline-flex size-2.5 rounded-full bg-tertiary-container" aria-hidden />
            <span className="font-[family-name:var(--font-label)] text-[11px] font-bold uppercase tracking-widest text-primary">
              Portal Administrasi Terpadu
            </span>
            {me.rw?.kelurahan && (
              <>
                <span className="text-outline-variant">·</span>
                <span className="font-[family-name:var(--font-label)] text-[11px] font-medium text-on-surface-variant">Kel. {me.rw.kelurahan}</span>
              </>
            )}
          </div>
          <h1 className="m-0 text-2xl font-extrabold tracking-tight text-on-surface md:text-[28px]">
            Selamat bertugas, {me.name}{" "}
            <span className="font-normal text-primary">
              ({roleLabel(me)}
              {!isRw && myRt ? ` · ${myRt}` : ""})
            </span>
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-on-surface-variant">
            Ringkasan performa pelayanan, administrasi digital, dan keamanan wilayah{" "}
            {isRw ? (me.rw?.name ?? "RW") : myRt}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canAnnouncements && (
            <Button variant="outline" size="sm" onClick={() => navigate("/pengumuman")}>
              <Megaphone className="size-4 text-primary" aria-hidden />
              Pengumuman
            </Button>
          )}
          {canLetters && (
            <Button size="sm" onClick={() => navigate("/surat")}>
              Buka antrean surat
            </Button>
          )}
        </div>
      </div>

      <PageBody>
        {failed.length > 0 && <ErrorState error={failed[0].error} onRetry={() => failed.forEach((q) => q.refetch())} />}

        {/* Pintasan — hanya modul yang boleh diakses role ini */}
        {shortcutCards.length > 0 && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {shortcutCards.map((q) => (
              <button
                key={q.to}
                type="button"
                onClick={() => navigate(q.to)}
                className="flex items-center gap-3 rounded-2xl bg-surface-container-lowest p-3 text-left shadow-sm transition-shadow hover:shadow-md"
              >
                <span className={`grid size-10 place-items-center rounded-full ${q.tone}`}>
                  <q.icon className="size-4" aria-hidden />
                </span>
                <span className="text-sm font-semibold text-on-surface">{q.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Notifikasi terkini — GET /me/notifications (reset password, daftar warga, surat, SOS, …) */}
        <section id="notif-terkini" className={card}>
          <SectionHeader
            title={
              <span className="inline-flex items-center gap-2">
                <Bell className="size-5 text-primary" aria-hidden />
                Notifikasi terkini
                {typeof notifs.data?.meta.unread === "number" && notifs.data.meta.unread > 0 && (
                  <span className="inline-flex items-center rounded-full bg-primary-fixed px-3 py-0.5 font-[family-name:var(--font-label)] text-[11px] font-semibold tracking-[0.02em] text-on-primary-fixed">
                    {notifs.data.meta.unread} belum dibaca
                  </span>
                )}
              </span>
            }
            action={
              <span className="flex flex-wrap items-center gap-3">
                {notifs.data && notifs.data.meta.unread > 0 && (
                  <button
                    type="button"
                    className={link}
                    onClick={() => markRead.mutate(undefined)}
                    disabled={markRead.isPending}
                  >
                    Tandai semua dibaca
                  </button>
                )}
                <button type="button" className={link} onClick={() => navigate("/notifikasi")}>
                  Lihat semua
                </button>
              </span>
            }
          />
          {notifs.isLoading && <ListSkeleton rows={4} aside label="Memuat notifikasi…" />}
          {notifs.data?.data.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => openNotif(n)}
              className={cn(
                "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 border-b border-outline-variant/30 py-3 text-left last:border-0 hover:bg-surface-container-low",
                !n.read && "bg-primary-fixed/25",
              )}
            >
              <span
                className={cn("mt-1.5 size-2 flex-none rounded-full", n.read ? "bg-outline-variant" : "bg-primary")}
                aria-hidden
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className={cn("truncate text-sm", n.read ? "font-semibold" : "font-bold")}>{n.title}</span>
                  <Badge tone="warm">{staffNotifLabel(n.type)}</Badge>
                </span>
                <span className="line-clamp-2 text-[12.5px] text-on-surface-variant">{n.body}</span>
              </span>
              <span className="meta whitespace-nowrap text-[11px]">{formatDateTime(n.createdAt)}</span>
            </button>
          ))}
          {notifs.data && notifs.data.data.length === 0 && (
            <EmptyState title="Belum ada notifikasi">
              Permintaan reset password, pendaftaran warga, antrean surat, SOS, dan setoran RT akan muncul di sini.
            </EmptyState>
          )}
        </section>

        {/* KPI grid */}
        {kpiCards.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {kpiCards.map((k) => (
              <button
                key={k.label}
                type="button"
                onClick={k.onClick}
                className="relative overflow-hidden rounded-2xl bg-surface-container-lowest p-5 text-left shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="eyebrow">{k.label}</span>
                  <span className={`grid size-9 place-items-center rounded-full ${k.tint}`}>
                    <k.icon className="size-4" aria-hidden />
                  </span>
                </div>
                <div className={`mb-1 text-3xl font-extrabold tracking-tight ${k.accent ? "text-secondary" : "text-on-surface"}`}>{k.value}</div>
                <div className="flex items-center gap-1.5 text-[12px] text-on-surface-variant">
                  {canRwFinance && k.label.startsWith("Saldo") && (
                    <span className="inline-flex items-center rounded-full bg-tertiary-fixed/30 px-2 py-0.5 font-semibold text-tertiary-container">
                      <TrendingUp className="mr-0.5 size-3.5" aria-hidden />
                      Kas RW
                    </span>
                  )}
                  <span>{k.note}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {canLetters && (
            <section className={lettersHero ? heroCard : card}>
              <SectionHeader
                title="Menunggu TTD Anda"
                action={
                  <button type="button" className={link} onClick={() => navigate("/surat")}>
                    Semua surat
                  </button>
                }
              />
              {letters.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-2.5 border-b border-outline-variant/30 py-3 last:border-0">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-bold">{l.template.name}</span>
                    <span className="meta text-[12.5px]">
                      {l.applicant.name} · {l.rt.code}
                    </span>
                  </div>
                  <Button size="sm" onClick={() => navigate(`/surat/${l.id}`)}>
                    Tinjau
                  </Button>
                </div>
              ))}
              {pending.isLoading && <ListSkeleton rows={3} aside label="Memuat surat…" />}
              {pending.data && letters.length === 0 && (
                <p className="m-0 py-3 text-sm text-on-surface-variant">
                  Antrean TTD kosong.{" "}
                  <button type="button" className={link} onClick={() => navigate("/surat")}>
                    Buka daftar surat
                  </button>
                </p>
              )}
            </section>
          )}

          {canComplaints && (
            <section className={card}>
              <SectionHeader
                title="Pengaduan terbaru"
                action={
                  <button type="button" className={link} onClick={() => navigate("/pengaduan")}>
                    Semua
                  </button>
                }
              />
              {complaints.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => navigate(`/pengaduan?id=${p.id}`)}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-outline-variant/30 py-3 text-left last:border-0 hover:bg-surface-container-low"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">{p.title}</span>
                    <span className="meta text-[12.5px]">
                      {p.rt.code} · {formatDateTime(p.createdAt)}
                    </span>
                  </span>
                  <Badge tone={COMPLAINT_TONE[p.status]}>{COMPLAINT_STATUS[p.status]}</Badge>
                </button>
              ))}
              {complaintList.isLoading && <ListSkeleton rows={4} aside label="Memuat pengaduan…" />}
              {complaintList.data && complaints.length === 0 && (
                <EmptyState title="Belum ada pengaduan">Kritik, saran, atau laporan warga akan muncul di sini.</EmptyState>
              )}
            </section>
          )}

          {canRwFinance && canLetters && (
            <section className={card}>
              <SectionHeader
                title="Keuangan RW"
                action={
                  <button type="button" className={link} onClick={() => navigate("/keuangan")}>
                    Buka
                  </button>
                }
              />
              {finance.isLoading && <ListSkeleton rows={3} label="Memuat keuangan…" />}
              {fin && (
                <div className="flex flex-col gap-2 py-3 text-sm">
                  <div className="flex justify-between">
                    <span>Saldo kas RW</span>
                    <span className="font-mono font-semibold">{rupiah(fin.balance)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tunggakan setoran RT</span>
                    <span className={`font-mono font-semibold ${fin.deposits.arrearsAmount ? "text-secondary" : ""}`}>
                      {rupiah(fin.deposits.arrearsAmount)}
                    </span>
                  </div>
                  <span className="text-xs text-on-surface-variant">
                    {fin.deposits.inArrears ? `${fin.deposits.inArrears} RT menunggak` : "Semua RT lancar"}
                    {fin.deposits.pendingVerification ? ` · ${fin.deposits.pendingVerification} setoran menunggu verifikasi` : ""}
                  </span>
                </div>
              )}
            </section>
          )}

          {canAnnouncements && (
            <section className={card}>
              <SectionHeader
                title="Pengumuman terbaru"
                action={
                  <button type="button" className={link} onClick={() => navigate("/pengumuman")}>
                    Semua
                  </button>
                }
              />
              {announcements.data?.data.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => navigate("/pengumuman")}
                  className="flex flex-col gap-0.5 border-b border-outline-variant/30 py-3 text-left last:border-0 hover:bg-surface-container-low"
                >
                  <span className="text-sm font-semibold">{a.title}</span>
                  <span className="text-[12.5px] text-on-surface-variant">
                    {a.targets.all ? "Semua RT" : a.targets.rts.map((r) => r.code).join(" · ")} · {formatDateTime(a.publishedAt)} · dibaca {a.readCount}/
                    {a.recipientCount} KK
                  </span>
                </button>
              ))}
              {announcements.isLoading && <ListSkeleton rows={3} label="Memuat pengumuman…" />}
              {announcements.data?.data.length === 0 && <span className="py-3.5 text-sm text-on-surface-variant">Belum ada pengumuman.</span>}
            </section>
          )}
        </div>
      </PageBody>
    </>
  );
}
