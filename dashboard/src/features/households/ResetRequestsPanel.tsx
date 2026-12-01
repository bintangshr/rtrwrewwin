import { useState } from "react";
import { useNavigate } from "react-router";
import { ErrorState } from "@/components/ui/Page";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { canManageHouseholds } from "./shared";

type ResetRequest = {
  id: string;
  household: { id: string; name: string; phone: string; houseNo: string | null };
  rt: string;
  createdAt: string;
};

/**
 * Permintaan "lupa password" dari aplikasi warga. Pengurus membuka data warga lalu menekan "Reset password warga";
 * permintaannya otomatis selesai setelah password direset.
 */
export function ResetRequestsPanel() {
  const me = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [dismiss, setDismiss] = useState<ResetRequest | null>(null);
  const canManage = canManageHouseholds(me);
  // Hanya Ketua RW / Ketua–Sekretaris RT yang boleh memanggil endpoint ini; peran lain jangan fetch (hindari ErrorState 403 di halaman warga).
  const list = useQuery({
    queryKey: ["households", "password-requests"],
    queryFn: () => api<{ data: ResetRequest[] }>("/households/password-requests"),
    enabled: canManage,
  });
  const rows = list.data?.data ?? [];
  if (!canManage) return null;
  // Panel kosong disembunyikan, tetapi gagal muat harus terlihat agar permintaan tidak "hilang".
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  if (!rows.length) return null;

  return (
    <section className="civic-callout civic-callout-urgent flex flex-col gap-2">
      <span className="flex items-center gap-2 text-sm font-bold">
        <KeyRound className="size-4" aria-hidden /> {rows.length} warga meminta reset password lewat aplikasi
      </span>
      <span className="text-[12.5px]">
        Pastikan permintaan berasal dari pemilik akun (mis. hubungi nomornya), lalu buka datanya dan tekan <strong>Reset password warga</strong>.
        {!canManage && " Reset dilakukan oleh Ketua atau Sekretaris RT."}
      </span>
      <div className="flex flex-col">
        {rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-secondary/30 py-2 text-sm">
            <span className="flex flex-col">
              <span className="font-semibold">
                {r.household.name} · {r.rt}
                {r.household.houseNo && ` No. ${r.household.houseNo}`}
              </span>
              <span className="text-[12.5px]">
                {r.household.phone} · diminta {formatDateTime(r.createdAt)}
              </span>
            </span>
            <span className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => navigate(`/warga/${r.household.id}`)}>
                Buka data warga
              </Button>
              {canManage && (
                <Button size="sm" variant="ghost" onClick={() => setDismiss(r)}>
                  Abaikan
                </Button>
              )}
            </span>
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={dismiss !== null}
        title="Abaikan permintaan?"
        confirmLabel="Abaikan"
        onClose={() => setDismiss(null)}
        onConfirm={async () => {
          try {
            await api(`/households/password-requests/${dismiss!.id}/dismiss`, { method: "POST" });
            toast.success("Permintaan diabaikan.");
            await qc.invalidateQueries({ queryKey: ["households", "password-requests"] });
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal.");
          }
          setDismiss(null);
        }}
      >
        Permintaan reset password dari <strong>{dismiss?.household.name}</strong> ditutup tanpa mengubah password. Gunakan bila permintaan bukan dari pemilik
        akun.
      </ConfirmDialog>
    </section>
  );
}
