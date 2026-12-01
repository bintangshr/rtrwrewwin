import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/cn";

type Toast = { id: number; kind: "success" | "error"; message: string };
type ToastApi = { success: (message: string) => void; error: (message: string) => void };

const ToastContext = createContext<ToastApi | null>(null);
let seq = 0;

/** Umpan balik singkat untuk setiap aksi penting. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (kind: Toast["kind"], message: string) => {
      const id = ++seq;
      setToasts((t) => [...t.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), kind === "error" ? 6000 : 3500);
    },
    [dismiss],
  );
  const api = useMemo<ToastApi>(() => ({ success: (m) => push("success", m), error: (m) => push("error", m) }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="fixed right-5 z-50 flex w-[min(380px,calc(100vw-40px))] flex-col gap-2 bottom-[calc(72px+env(safe-area-inset-bottom)+0.75rem)] md:bottom-5"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={cn(
              "flex items-start gap-3 rounded-2xl border bg-surface-container-lowest px-4 py-3 text-sm shadow-md",
              t.kind === "error" ? "border-secondary/30" : "border-outline-variant/40",
            )}
          >
            {t.kind === "error" ? (
              <AlertCircle className="mt-0.5 size-4 flex-none text-secondary" />
            ) : (
              <CheckCircle2 className="mt-0.5 size-4 flex-none text-tertiary-container" />
            )}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Tutup notifikasi"
              className="grid size-10 shrink-0 place-items-center rounded-full text-outline hover:bg-surface-container hover:text-on-surface"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast harus dipakai di dalam <ToastProvider>");
  return ctx;
}
