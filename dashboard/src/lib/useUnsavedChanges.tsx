import { useCallback, useEffect, useRef } from "react";
import { useBlocker } from "react-router";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/**
 * Cegah perubahan hilang: tanya dulu sebelum pindah halaman di dalam aplikasi,
 * dan munculkan peringatan bawaan browser saat tab ditutup / dimuat ulang.
 * Panggil `allowLeave()` tepat sebelum navigasi setelah berhasil menyimpan.
 */
export function useUnsavedChanges(dirty: boolean) {
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const skip = useRef(false);

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }: { currentLocation: { pathname: string }; nextLocation: { pathname: string } }) =>
        dirtyRef.current && !skip.current && currentLocation.pathname !== nextLocation.pathname,
      [],
    ),
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const allowLeave = useCallback(() => {
    skip.current = true;
  }, []);

  const dialog = (
    <ConfirmDialog
      open={blocker.state === "blocked"}
      title="Tinggalkan halaman?"
      confirmLabel="Tinggalkan"
      danger
      onClose={() => blocker.reset?.()}
      onConfirm={async () => blocker.proceed?.()}
    >
      Perubahan yang belum disimpan akan hilang.
    </ConfirmDialog>
  );

  return { allowLeave, dialog };
}
