import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { GuestOnly, RequireAbility, RequireAuth, RequireModule, RequireSettings } from "@/auth/guards";
import { useAuth } from "@/auth/AuthProvider";
import { canManageHouseholds } from "@/features/households/shared";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage } from "@/features/auth/LoginPage";
import { ForcePasswordChangePage } from "@/features/auth/ForcePasswordChangePage";
import { NoAccessPage, NotFoundPage } from "@/features/misc/NoAccessPage";
import { RootErrorPage, RouteErrorPage } from "@/features/misc/RouteErrorPage";
import { FEATURES } from "@/lib/features";
import type { ModuleKey, SettingsSection } from "@/lib/types";
import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { PageSkeleton } from "@/components/ui/Skeleton";

/** Halaman dimuat saat dibuka (code splitting): editor & kanvas TTD tidak membebani halaman lain. */
function page(loader: () => Promise<{ default: ComponentType }>) {
  const C = lazy(loader);
  return function LazyPage() {
    return (
      <Suspense fallback={<PageSkeleton />}>
        <C />
      </Suspense>
    );
  };
}

const OverviewPage = page(() => import("@/features/overview/OverviewPage").then((m) => ({ default: m.OverviewPage })));
const NotificationsPage = page(() => import("@/features/notifications/NotificationsPage").then((m) => ({ default: m.NotificationsPage })));
const CctvPage = page(() => import("@/features/cctv/CctvPage").then((m) => ({ default: m.CctvPage })));
const RoleMatrixPage = page(() => import("@/features/governance/RoleMatrixPage").then((m) => ({ default: m.RoleMatrixPage })));
const ComplaintsPage = page(() => import("@/features/complaints/ComplaintsPage").then((m) => ({ default: m.ComplaintsPage })));
const SecurityPage = page(() => import("@/features/security/SecurityPage").then((m) => ({ default: m.SecurityPage })));
const EmergenciesPage = page(() => import("@/features/emergencies/EmergenciesPage").then((m) => ({ default: m.EmergenciesPage })));
const LettersPage = page(() => import("@/features/letters/LettersPage").then((m) => ({ default: m.LettersPage })));
const LetterDetailPage = page(() => import("@/features/letters/LetterDetailPage").then((m) => ({ default: m.LetterDetailPage })));
const FinancePage = page(() => import("@/features/finance/FinancePage").then((m) => ({ default: m.FinancePage })));
const AnnouncementsPage = page(() => import("@/features/announcements/AnnouncementsPage").then((m) => ({ default: m.AnnouncementsPage })));
const RtAdminsPage = page(() => import("@/features/rt-admins/RtAdminsPage").then((m) => ({ default: m.RtAdminsPage })));
const HouseholdsPage = page(() => import("@/features/households/HouseholdsPage").then((m) => ({ default: m.HouseholdsPage })));
const RegisterHouseholdPage = page(() => import("@/features/households/RegisterHouseholdPage").then((m) => ({ default: m.RegisterHouseholdPage })));
const HouseholdDetailPage = page(() => import("@/features/households/HouseholdDetailPage").then((m) => ({ default: m.HouseholdDetailPage })));
const TemplatesPage = page(() => import("@/features/templates/TemplatesPage").then((m) => ({ default: m.TemplatesPage })));
const TemplateEditorPage = page(() => import("@/features/templates/TemplateEditorPage").then((m) => ({ default: m.TemplateEditorPage })));
const TemplateDetailPage = page(() => import("@/features/templates/TemplateDetailPage").then((m) => ({ default: m.TemplateDetailPage })));
const AccountSettingsPage = page(() => import("@/features/settings/AccountSettingsPage").then((m) => ({ default: m.AccountSettingsPage })));
const SignatureSettingsPage = page(() => import("@/features/settings/SignatureSettingsPage").then((m) => ({ default: m.SignatureSettingsPage })));
const RwAdminsSettingsPage = page(() => import("@/features/settings/RwAdminsSettingsPage").then((m) => ({ default: m.RwAdminsSettingsPage })));
const CctvSettingsPage = page(() => import("@/features/settings/SystemSettingsPages").then((m) => ({ default: m.CctvSettingsPage })));
const NotificationsSettingsPage = page(() => import("@/features/settings/SystemSettingsPages").then((m) => ({ default: m.NotificationsSettingsPage })));
const ProfileSettingsPage = page(() => import("@/features/settings/ProfileSettingsPage").then((m) => ({ default: m.ProfileSettingsPage })));
const RegionSettingsPage = page(() => import("@/features/settings/SystemSettingsPages").then((m) => ({ default: m.RegionSettingsPage })));

// Pemeriksaan izin di sini hanya untuk tampilan (menu tersembunyi = halaman tertutup);
// izin yang sebenarnya selalu diperiksa server di setiap endpoint.
const mod = (module: ModuleKey, el: ReactNode) => <RequireModule module={module}>{el}</RequireModule>;
const setting = (section: SettingsSection | "rw-admins", el: ReactNode) => <RequireSettings section={section}>{el}</RequireSettings>;

/** Beranda: Ringkasan bila punya modulnya; PIC Keamanan RW (tanpa Ringkasan) langsung ke Satpam & Jadwal Jaga. */
function Home() {
  const { me } = useAuth();
  if (me && !me.modules.includes("dashboard") && me.modules.includes("security")) return <Navigate to="/keamanan" replace />;
  return mod("dashboard", <OverviewPage />);
}

const shellPages: RouteObject[] = [
  { index: true, element: <Home /> },
  { path: "notifikasi", element: <NotificationsPage /> },
  // CCTV: UI Pusat Komando selalu bisa dibuka untuk demo (stream live menunggu BE).
  { path: "cctv", element: <CctvPage /> },
  { path: "darurat", element: mod("emergencies", <EmergenciesPage />) },
  { path: "keamanan", element: mod("security", <SecurityPage />) },
  { path: "pengaduan", element: mod("complaints", <ComplaintsPage />) },
  { path: "surat", element: mod("letters", <LettersPage />) },
  { path: "surat/:id", element: mod("letters", <LetterDetailPage />) },
  { path: "keuangan", element: mod("finance", <FinancePage />) },
  { path: "pengumuman", element: mod("announcements", <AnnouncementsPage />) },
  { path: "warga", element: mod("households", <HouseholdsPage />) },
  { path: "warga/daftar", element: mod("households", <RequireAbility allow={canManageHouseholds}><RegisterHouseholdPage /></RequireAbility>) },
  { path: "warga/:id", element: mod("households", <HouseholdDetailPage />) },
  { path: "template", element: mod("templates", <TemplatesPage />) },
  { path: "template/baru", element: mod("templates", <TemplateEditorPage />) },
  { path: "template/:id", element: mod("templates", <TemplateDetailPage />) },
  { path: "admin-rt", element: mod("rt_admins", <RtAdminsPage />) },
  { path: "tata-kelola", element: <RoleMatrixPage /> },
  { path: "setting", element: <Navigate to="/setting/akun" replace /> },
  { path: "setting/profil", element: setting("profile", <ProfileSettingsPage />) },
  { path: "setting/wilayah", element: setting("region", <RegionSettingsPage />) },
  { path: "setting/tanda-tangan", element: setting("signature", <SignatureSettingsPage />) },
  { path: "setting/notifikasi", element: setting("notifications", <NotificationsSettingsPage />) },
  ...(FEATURES.cctv ? [{ path: "setting/cctv", element: setting("cctv", <CctvSettingsPage />) }] : []),
  { path: "setting/akun", element: setting("account", <AccountSettingsPage />) },
  { path: "setting/admin-rw", element: setting("rw-admins", <RwAdminsSettingsPage />) },
  { path: "tidak-ada-akses", element: <NoAccessPage /> },
  { path: "*", element: <NotFoundPage /> },
];

// Error di satu halaman tampil di dalam kerangka (menu tetap bisa dipakai); error di luar kerangka ditangkap RootErrorPage.
export const router = createBrowserRouter([
  {
    errorElement: <RootErrorPage />,
    children: [
      {
        path: "/login",
        element: (
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        ),
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "/ganti-password", element: <ForcePasswordChangePage /> },
          {
            element: <AppShell />,
            children: [{ errorElement: <RouteErrorPage />, children: shellPages }],
          },
        ],
      },
    ],
  },
]);
