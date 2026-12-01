import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ErrorState } from "@/components/ui/Page";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { HouseholdDetail, HouseholdListItem, Paginated } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { canManageHouseholds } from "./shared";

// Pendaftaran dari aplikasi warga: menunggu persetujuan Admin RW / Ketua / Sekretaris RT.

function useDecide(onDone?: (h: HouseholdDetail) => void) {
  const toast = useToast();
  const qc = useQueryClient();
  return async (h: { id: string; headName: string }, decision: { approve: true } | { approve: false; reason: string }) => {
    const updated = await api<HouseholdDetail>(`/households/${h.id}/${decision.approve ? "approve" : "reject"}`, {
      method: "POST",
      ...(!decision.approve && { body: { reason: decision.reason } }),
    });
    toast.success(decision.approve ? `${h.headName} disetujui. Warga mendapat notifikasi.` : `Pendaftaran ${h.headName} ditolak.`);
    await qc.invalidateQueries({ queryKey: ["households"] });
    onDone?.(updated);
  };
}

/** Dialog alasan penolakan. */
function RejectDialog({
  household,
  onClose,
  onSubmit,
}: {
  household: { headName: string } | null;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (household) {
      setReason("");
      setError(null);
    }
  }, [household]);
  return (
    <Modal open={household !== null} onClose={onClose} title="Tolak pendaftaran" size="sm">
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (reason.trim().length < 5) return setError("Alasan minimal 5 karakter.");
          setBusy(true);
          try {
            await onSubmit(reason.trim());
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Gagal menolak pendaftaran.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="m-0 text-[13px] text-muted">
          Alasan tampil ke <strong>{household?.headName}</strong> saat login. Nomor HP-nya bisa dipakai mendaftar ulang dengan data yang benar.
        </p>
        <Field label="Alasan penolakan" error={error ?? undefined} required>
          {(p) => (
            <Textarea
              {...p}
              value={reason}
              maxLength={300}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mis. bukan warga RT kami / alamat tidak sesuai"
            />
          )}
        </Field>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="accent" loading={busy}>
            Tolak pendaftaran
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Panel di Data Warga: daftar pendaftaran yang menunggu persetujuan. */
export function RegistrationsPanel() {
  const me = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const canDecide = canManageHouseholds(me);
  const decide = useDecide();
  const [approving, setApproving] = useState<HouseholdListItem | null>(null);
  const [rejecting, setRejecting] = useState<HouseholdListItem | null>(null);
  const list = useQuery({
    queryKey: ["households", "registrations"],
    queryFn: () => api<Paginated<HouseholdListItem>>("/households", { query: { registration: "PENDING", pageSize: 50 } }),
  });
  const rows = list.data?.data ?? [];
  // Panel kosong disembunyikan, tetapi gagal muat harus terlihat agar pendaftar tidak "hilang".
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />;
  if (!rows.length) return null;

  return (
    <section className="civic-card flex flex-col gap-2 p-4 md:p-5">
      <span className="flex items-center gap-2 text-sm font-bold">
        <UserPlus className="size-4" aria-hidden /> {list.data?.meta.total ?? rows.length} pendaftaran baru dari aplikasi menunggu persetujuan
      </span>
      <span className="text-[12.5px] text-muted">
        Pastikan pendaftar benar warga RT ini (mis. hubungi nomornya atau cek alamat) sebelum menyetujui. Setelah disetujui, warga bisa memakai semua fitur
        aplikasi. Tanda “cocok dengan data RW” berarti NIK-nya sudah ada di data pengurus.
        {!canDecide && " Persetujuan dilakukan oleh Ketua RW, atau Ketua / Sekretaris RT."}
        {list.data && list.data.meta.total > rows.length && ` Ditampilkan ${rows.length} pertama (urut RT & nomor rumah); sisanya muncul setelah yang ini diproses.`}
      </span>
      <div className="flex flex-col">
        {rows.map((h) => (
          <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-2 text-sm">
            <span className="flex flex-col">
              <span className="font-semibold">
                {h.headName} · {h.rt.code}
                {h.houseNo && ` No. ${h.houseNo}`}
                {h.street && `, ${h.street}`}
              </span>
              <span className="text-[12.5px] text-muted">
                NIK {h.nikMasked} · {h.phone} · daftar {h.account ? formatDateTime(h.account.createdAt) : "–"} ·{" "}
                {h.completeness.complete ? "data keluarga lengkap" : `${h.completeness.missing.length} data belum dilengkapi`}
              </span>
              {h.registeredVia === "STAFF" && (
                <span className="mt-0.5 self-start">
                  <Badge>Cocok dengan data RW</Badge>
                </span>
              )}
            </span>
            <span className="flex gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => navigate(`/warga/${h.id}`)}>
                Lihat data
              </Button>
              {canDecide && (
                <>
                  <Button size="sm" onClick={() => setApproving(h)}>
                    Setujui
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRejecting(h)}>
                    Tolak
                  </Button>
                </>
              )}
            </span>
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={approving !== null}
        title="Setujui pendaftaran?"
        confirmLabel="Setujui"
        onClose={() => setApproving(null)}
        onConfirm={async () => {
          try {
            await decide(approving!, { approve: true });
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal menyetujui.");
          }
          setApproving(null);
        }}
      >
        {approving && <ApproveText household={approving} />}
      </ConfirmDialog>
      <RejectDialog
        household={rejecting}
        onClose={() => setRejecting(null)}
        onSubmit={async (reason) => {
          await decide(rejecting!, { approve: false, reason });
          setRejecting(null);
        }}
      />
    </section>
  );
}

/** Banner di halaman detail warga untuk pendaftaran yang menunggu / ditolak. */
export function RegistrationBanner({ household: h, onUpdated }: { household: HouseholdDetail; onUpdated: (h: HouseholdDetail) => void }) {
  const me = useMe();
  const toast = useToast();
  const decide = useDecide(onUpdated);
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const canDecide = canManageHouseholds(me);

  if (h.account?.approval === "REJECTED") {
    return (
      <div className="border border-outline-variant px-4 py-3 text-sm">
        <strong>Pendaftaran ditolak.</strong> Alasan: {h.account.rejectReason?.replace(/[.!\s]+$/, "") ?? "–"}. Warga bisa mendaftar ulang dari aplikasi.
      </div>
    );
  }
  if (h.account?.approval !== "PENDING") return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-secondary bg-secondary-fixed px-4 py-3 text-sm text-on-secondary-fixed">
      <span>
        <strong>Menunggu persetujuan.</strong> Warga ini mendaftar lewat aplikasi
        {h.registeredVia === "STAFF" ? " dan NIK-nya cocok dengan data RW" : ""}. Sebelum disetujui, fitur aplikasi terkunci.
      </span>
      {canDecide && (
        <span className="flex gap-1.5">
          <Button size="sm" onClick={() => setApproving(true)}>
            Setujui
          </Button>
          <Button size="sm" variant="outline" onClick={() => setRejecting(true)}>
            Tolak
          </Button>
        </span>
      )}
      <ConfirmDialog
        open={approving}
        title="Setujui pendaftaran?"
        confirmLabel="Setujui"
        onClose={() => setApproving(false)}
        onConfirm={async () => {
          try {
            await decide(h, { approve: true });
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal menyetujui.");
          }
          setApproving(false);
        }}
      >
        <ApproveText household={h} />
      </ConfirmDialog>
      <RejectDialog
        household={rejecting ? h : null}
        onClose={() => setRejecting(false)}
        onSubmit={async (reason) => {
          await decide(h, { approve: false, reason });
          setRejecting(false);
        }}
      />
    </div>
  );
}

/** Penjelasan dampak persetujuan: KK baru dari aplikasi diakui sebagai warga RT; data RW yang cocok terhubung ke akunnya. */
function ApproveText({ household: h }: { household: HouseholdListItem }) {
  return (
    <>
      <strong>{h.headName}</strong> ({h.phone}) {h.registeredVia === "SELF" ? `diakui sebagai warga ${h.rt.code}. ` : `terhubung ke data warga ${h.rt.code}. `}
      Semua fitur aplikasi terbuka.
    </>
  );
}
