import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError, onSessionExpired, refreshAccessToken, setAccessToken } from "@/lib/api";
import type { Me, Theme } from "@/lib/types";

type Status = "loading" | "authenticated" | "anonymous";

type AuthContextValue = {
  status: Status;
  me: Me | null;
  login: (identifier: string, password: string) => Promise<Me>;
  logout: () => Promise<void>;
  /** Muat ulang profil (setelah ubah profil, ganti password, simpan TTD). */
  reloadMe: () => Promise<Me | null>;
  setMe: (me: Me) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>("loading");
  const [me, setMeState] = useState<Me | null>(null);

  const hasSession = useRef(false);
  const setMe = useCallback((value: Me) => {
    hasSession.current = true;
    setMeState(value);
    setStatus("authenticated");
  }, []);

  const clear = useCallback(() => {
    hasSession.current = false;
    setAccessToken(null);
    setMeState(null);
    setStatus("anonymous");
    queryClient.clear(); // jangan tinggalkan data akun sebelumnya di cache
  }, [queryClient]);

  const reloadMe = useCallback(async () => {
    try {
      const value = await api<Me>("/me");
      setMe(value);
      return value;
    } catch (e) {
      // Hanya sesi yang ditolak server yang mengeluarkan pengguna; gangguan jaringan sesaat tidak.
      const rejected = e instanceof ApiError && (e.status === 401 || e.status === 403);
      if (rejected || !hasSession.current) clear();
      return null;
    }
  }, [clear, setMe]);

  // Pulihkan sesi dari cookie refresh saat aplikasi dibuka.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ok = await refreshAccessToken();
      if (cancelled) return;
      if (ok) await reloadMe();
      else setStatus("anonymous");
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadMe]);

  useEffect(() => onSessionExpired(clear), [clear]);

  useEffect(() => applyTheme(me?.theme ?? "SYSTEM"), [me?.theme]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const res = await api<{ accessToken: string; user: Me }>("/auth/login", {
        method: "POST",
        body: { identifier, password },
      });
      setAccessToken(res.accessToken);
      setMe(res.user);
      return res.user;
    },
    [setMe],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      clear();
    }
  }, [clear]);

  const value = useMemo(() => ({ status, me, login, logout, reloadMe, setMe }), [status, me, login, logout, reloadMe, setMe]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}

/** Pengguna yang sudah login (dipakai di halaman yang dijaga RequireAuth). */
export function useMe(): Me {
  const { me } = useAuth();
  if (!me) throw new Error("useMe dipanggil sebelum login");
  return me;
}

/** Portal pengurus selalu mode terang (Civic Prestige). */
export function applyTheme(_theme?: Theme) {
  document.documentElement.dataset.theme = "light";
  document.documentElement.classList.remove("dark");
}
