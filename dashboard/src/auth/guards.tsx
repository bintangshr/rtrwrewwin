import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "./AuthProvider";
import { isRwFull } from "@/lib/format";
import type { Me, ModuleKey, SettingsSection } from "@/lib/types";
import { FullPageSpinner } from "@/components/ui/Spinner";
import { AppShellSkeleton } from "@/components/ui/Skeleton";

/** Halaman hanya untuk pengguna login. Akun yang wajib ganti password diarahkan ke halaman ganti password. */
export function RequireAuth() {
  const { status, me } = useAuth();
  const location = useLocation();
  if (status === "loading") return <AppShellSkeleton />;
  if (status === "anonymous" || !me) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (me.mustChangePassword && location.pathname !== "/ganti-password") return <Navigate to="/ganti-password" replace />;
  return <Outlet />;
}

/** Halaman login hanya untuk yang belum login. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status === "loading") return <FullPageSpinner />;
  if (status === "authenticated") return <Navigate to="/" replace />;
  return children;
}

/**
 * Menu tanpa izin disembunyikan; bila URL-nya dibuka langsung, tampilkan "tidak ada akses".
 * Ini hanya kenyamanan tampilan: pemeriksaan izin yang sebenarnya tetap di server.
 */
export function RequireModule({ module, children }: { module: ModuleKey; children: ReactNode }) {
  const { me } = useAuth();
  if (!me?.modules.includes(module)) return <Navigate to="/tidak-ada-akses" replace />;
  return children;
}

export function RequireSettings({ section, children }: { section: SettingsSection | "rw-admins"; children: ReactNode }) {
  const { me } = useAuth();
  const allowed = section === "rw-admins" ? Boolean(me && isRwFull(me)) : me?.settingsSections.includes(section);
  if (!allowed) return <Navigate to="/tidak-ada-akses" replace />;
  return children;
}

/** Halaman aksi khusus (mis. daftarkan warga) hanya untuk peran yang boleh melakukannya. */
export function RequireAbility({ allow, children }: { allow: (me: Me) => boolean; children: ReactNode }) {
  const { me } = useAuth();
  if (!me || !allow(me)) return <Navigate to="/tidak-ada-akses" replace />;
  return children;
}
