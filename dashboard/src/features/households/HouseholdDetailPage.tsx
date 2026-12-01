import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Circle } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { formatDateOnly, formatDateTime } from "@/lib/format";
import type { HouseholdDetail } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageBody, PageHeader } from "@/components/ui/Page";
import { DetailSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { SetPasswordForm } from "@/features/accounts/StaffAccountForm";
import { HeadSection } from "./HeadSection";
import { KtpSection } from "./KtpSection";
import { MembersSection } from "./MembersSection";
import { RegistrationBanner } from "./RegistrationActions";
import { ResidenceSection } from "./ResidenceSection";
import { canManageHouseholds, canViewIdentity, RESIDENCE_LABEL } from "./shared";

export function HouseholdDetailPage() {
  const { id = "" } = useParams();
  const me = useMe();
  const qc = useQueryClient();
  const key = ["households", id];
  const detail = useQuery({ queryKey: key, queryFn: () => api<HouseholdDetail>(`/households/${id}`) });

  const onSaved = (h: HouseholdDetail) => {
    qc.setQueryData(key, h);
    qc.invalidateQueries({ queryKey: ["households"], exact: false, refetchType: "none" });
  };

  const h = detail.data;
  const editable = Boolean(h && h.status === "ACTIVE" && canManageHouseholds(me));

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Beranda", to: "/" }, { label: "Data Warga", to: "/warga" }, { label: h?.headName ?? "Detail" }]}
        title={h?.headName ?? "Data warga"}
      />
      <PageBody>
        {detail.isPending && <DetailSkeleton asideWidth="minmax(230px,280px)" label="Memuat data warga…" />}
        {detail.isError && <ErrorState error={detail.error} onRetry={() => detail.refetch()} />}
        {h && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(230px,280px)]">
            <div className="flex min-w-0 max-w-[860px] flex-col gap-[30px]">
              <RegistrationBanner household={h} onUpdated={onSaved} />
              {h.status === "MOVED" && (
                <div className="border border-outline-variant px-4 py-3 text-sm">
                  <strong>Ditandai pindah</strong> pada {formatDateOnly(h.movedAt)}. {h.moveNote}: data diarsipkan dan tidak bisa diubah.
                </div>
              )}
              <HeadSection household={h} editable={editable} canReveal={canViewIdentity(me)} onSaved={onSaved} />
              <MembersSection household={h} editable={editable} onSaved={onSaved} />
              <ResidenceSection household={h} editable={editable} onSaved={onSaved} />
              <KtpSection household={h} editable={editable} canView={canViewIdentity(me)} onSaved={onSaved} />
            </div>
            <SummaryAside household={h} canManage={canManageHouseholds(me)} onSaved={onSaved} />
          </div>
        )}
      </PageBody>
    </>
  );
}

function SummaryAside({ household: h, canManage, onSaved }: { household: HouseholdDetail; canManage: boolean; onSaved: (h: HouseholdDetail) => void }) {
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<"password" | "unlink" | "move" | "delete" | null>(null);
  const close = () => setDialog(null);
  const active = h.status === "ACTIVE";
  const missing = new Set(h.completeness.missing.map((m) => m.key));
  const checks = [
    { key: "kkNumber", label: "No. Kartu Keluarga" },
    { key: "houseNo", label: "No. rumah" },
    { key: "residenceStatus", label: "Status tempat tinggal" },
    ...(h.residenceStatus === "RENTED" ? [{ key: "rental", label: "Data kontrak" }] : []),
    { key: "ktp", label: "Foto KTP" },
  ];

  return (
    <aside className="civic-aside sticky top-[118px] gap-3.5 p-5">
      <span className="border-b border-outline-variant pb-1.5 font-sans text-[22px]">Ringkasan</span>
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-ink/60">Kepala keluarga</span>
        <span className="text-base font-bold">{h.headName}</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-ink/60">Jumlah jiwa</span>
          <span className="font-sans text-[30px] leading-none">{h.memberCount}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-ink/60">Tempat tinggal</span>
          <span className="text-sm font-bold">
            {h.rt.code}
            {h.houseNo ? ` · No. ${h.houseNo}` : ""}
          </span>
          {h.residenceStatus && <span className="text-[12.5px] text-muted">{RESIDENCE_LABEL[h.residenceStatus]}</span>}
        </div>
      </div>

      <div className="flex flex-col border-t border-outline-variant">
        {checks.map((c) => {
          const ok = !missing.has(c.key);
          return (
            <div
              key={c.key}
              className={`flex items-center gap-2 border-b border-outline-variant/30 py-[7px] text-[13px] ${ok ? "" : "text-secondary"}`}
            >
              {ok ? <CheckCircle2 className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
              <span>{c.label}</span>
            </div>
          );
        })}
      </div>
      {!h.completeness.complete && active && <span className="text-[12.5px] text-muted">Warga dapat melengkapi data ini sendiri lewat aplikasi.</span>}

      <div className="flex flex-col gap-1 border-t border-outline-variant pt-3">
        <span className="text-xs text-ink/60">Akun aplikasi warga</span>
        <span className="flex flex-wrap items-center gap-1.5 text-sm">
          {!h.account ? (
            <Badge tone="warm">Belum daftar</Badge>
          ) : h.account.approval === "PENDING" ? (
            <Badge tone="hot">Menunggu persetujuan</Badge>
          ) : h.account.approval === "REJECTED" ? (
            <Badge tone="out">Pendaftaran ditolak</Badge>
          ) : !h.account.active ? (
            <Badge>Nonaktif</Badge>
          ) : h.account.mustChangePassword ? (
            <Badge tone="warm">Belum ganti password awal</Badge>
          ) : (
            <Badge>Aktif</Badge>
          )}
        </span>
        {h.account ? (
          <>
            <span className="text-[12.5px] text-muted">Aktif sejak: {formatDateTime(h.account.createdAt)}</span>
            <span className="text-[12.5px] text-muted">Login terakhir: {h.account.lastLoginAt ? formatDateTime(h.account.lastLoginAt) : "belum pernah"}</span>
          </>
        ) : (
          <span className="text-[12.5px] text-muted">Warga mendaftar sendiri di aplikasi dengan nama, NIK, No. HP, RT, dan password.</span>
        )}
      </div>

      {canManage && active && (
        <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
          {h.account && (
            <>
              <Button variant="outline" className="justify-start" onClick={() => setDialog("password")}>
                Reset password warga
              </Button>
              <Button variant="outline" className="justify-start" onClick={() => setDialog("unlink")}>
                Lepas akun aplikasi
              </Button>
            </>
          )}
          <Button variant="outline" className="justify-start" onClick={() => setDialog("move")}>
            Tandai pindah
          </Button>
          <Button variant="danger" className="justify-start" onClick={() => setDialog("delete")}>
            Hapus (salah input)
          </Button>
        </div>
      )}

      <Modal open={dialog === "password"} onClose={close} title="Reset password warga" size="sm">
        {dialog === "password" && (
          <SetPasswordForm
            onCancel={close}
            hint={
              "Sesi aplikasi dicabut. Bagikan password lewat chat/telepon (jangan di grup). " +
              `Warga masuk dengan No. HP ${h.phone?.replace(/^\+62/, "0") ?? "terdaftar"} + password ini — ` +
              "jangan NIK dari tampilan tersamar (sering salah ketik). Lalu wajib buat password baru."
            }
            onSubmit={async (password) => {
              try {
                await api(`/households/${h.id}/account/password`, { method: "PUT", body: { password } });
                void qc.invalidateQueries({ queryKey: ["households", "password-requests"] });
                qc.invalidateQueries({ queryKey: ["households", h.id] });
                const hp = h.phone?.replace(/^\+62/, "0") ?? "No. HP terdaftar";
                toast.success(
                  `Password ${h.headName} direset. Masuk aplikasi: ${hp} + password ini, lalu ganti di layar wajib ganti password.`,
                );
                close();
              } catch (e) {
                toast.error(e instanceof ApiError ? e.message : "Gagal mereset password.");
                throw e;
              }
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={dialog === "unlink"}
        onClose={close}
        title="Lepas akun aplikasi?"
        confirmLabel="Lepas akun"
        danger
        onConfirm={async () => {
          try {
            onSaved(await api<HouseholdDetail>(`/households/${h.id}/account`, { method: "DELETE" }));
            toast.success("Akun dilepas. Warga bisa mendaftar ulang dari aplikasi.");
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal melepas akun.");
          }
          close();
        }}
      >
        Akun aplikasi <strong>{h.phone}</strong> dihapus dan langsung keluar dari semua perangkat. Data KK tetap tersimpan. Gunakan bila akun dibuat orang yang
        salah atau warga ganti nomor; warga lalu mendaftar ulang dari aplikasi.
      </ConfirmDialog>

      <Modal open={dialog === "move"} onClose={close} title="Tandai pindah" size="sm">
        {dialog === "move" && (
          <MoveForm
            onCancel={close}
            onSubmit={async (v) => {
              onSaved(
                await api<HouseholdDetail>(`/households/${h.id}/move`, { method: "POST", body: { note: v.note, ...(v.movedAt && { movedAt: v.movedAt }) } }),
              );
              toast.success(`${h.headName} ditandai pindah. Akun aplikasinya dinonaktifkan.`);
              close();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={dialog === "delete"}
        onClose={close}
        title="Hapus data warga?"
        confirmLabel="Hapus data"
        danger
        onConfirm={async () => {
          try {
            await api(`/households/${h.id}`, { method: "DELETE" });
            await qc.invalidateQueries({ queryKey: ["households"] });
            toast.success("Data warga dihapus.");
            navigate("/warga", { replace: true });
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : "Gagal menghapus.");
          }
        }}
      >
        Gunakan ini hanya untuk data yang <strong>salah input</strong>. Akun aplikasi & foto KTP ikut dihapus, dan NIK bisa didaftarkan ulang. Untuk warga yang
        pindah, gunakan <em>Tandai pindah</em> agar datanya tetap diarsipkan.
      </ConfirmDialog>
    </aside>
  );
}

const moveSchema = z.object({ movedAt: z.string(), note: z.string().trim().min(5, "Keterangan minimal 5 karakter.").max(500) });

function MoveForm({ onSubmit, onCancel }: { onSubmit: (v: z.infer<typeof moveSchema>) => Promise<void>; onCancel: () => void }) {
  const form = useForm<z.infer<typeof moveSchema>>({
    resolver: zodResolver(moveSchema),
    defaultValues: { movedAt: new Date().toISOString().slice(0, 10), note: "" },
  });
  const submit = form.handleSubmit(async (v) => {
    try {
      await onSubmit(v);
    } catch (e) {
      form.setError("note", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="m-0 text-[13px] text-muted">Data diarsipkan (tidak dihapus) dan akun aplikasi warga dinonaktifkan.</p>
      <Field label="Tanggal pindah">{(p) => <Input {...p} {...form.register("movedAt")} type="date" />}</Field>
      <Field label="Keterangan" error={form.formState.errors.note?.message} required>
        {(p) => <Textarea {...p} {...form.register("note")} placeholder="mis. Pindah ke Bandung" />}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Tandai pindah
        </Button>
      </div>
    </form>
  );
}
