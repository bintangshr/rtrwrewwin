import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { isPermissionShown } from "@/lib/features";
import { POSITION_LABEL } from "@/lib/format";
import type { OfficerPosition, Paginated, PermissionKey, PermissionMatrix, RtAdmin, RtSummary } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, Switch } from "@/components/ui/Field";
import { ActionMenu } from "@/components/ui/Menu";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageBody, PageHeader, SectionHeader } from "@/components/ui/Page";
import { ListSkeleton, RowsSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { SetPasswordForm, StaffAccountForm, toAccountBody } from "@/features/accounts/StaffAccountForm";

// Pengurus RT. Admin RW: semua RT, semua jabatan, dan batas izin per RT.
// Ketua RT: RT-nya sendiri: Sekretaris, Bendahara, dan Staf (jabatan bebas); akun Ketua hanya diubah Admin RW.

const OFFICERS: OfficerPosition[] = ["KETUA", "SEKRETARIS", "BENDAHARA"];
const MATRIX_POSITIONS: Exclude<OfficerPosition, "KETUA">[] = ["SEKRETARIS", "BENDAHARA"];

const PERMISSION_NOTES: Record<PermissionKey, string> = {
  "letter.sign_rt": "Tinjau & tanda tangani surat warga RT-nya",
  "billing.pay_rt": "Lihat tagihan dari RW & kirim bukti setoran",
  "complaint.handle": "Hanya pengaduan dari RT-nya",
  "cctv.view_rt": "Kamera di RT-nya saja",
  "announcement.send_rt": "Ke warga RT-nya saja",
};

type Dialog =
  | { kind: "create"; position: OfficerPosition }
  | { kind: "createStaff" }
  | { kind: "replace"; account: RtAdmin }
  | { kind: "edit"; account: RtAdmin }
  | { kind: "staffRole"; account: RtAdmin }
  | { kind: "password"; account: RtAdmin }
  | { kind: "toggle"; account: RtAdmin }
  | { kind: "delete"; account: RtAdmin }
  | null;

const accountLabel = (a: RtAdmin) => (a.position === "STAF" ? (a.title ?? "Staf") : POSITION_LABEL[a.position ?? "STAF"]);

export function RtAdminsPage() {
  const me = useMe();
  const isRw = me.role === "RW_ADMIN";
  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts") });
  const [rtId, setRtId] = useState<string | null>(null);

  useEffect(() => {
    if (!rtId && rts.data?.data[0]) setRtId(rts.data.data[0].id);
  }, [rts.data, rtId]);
  const rt = rts.data?.data.find((r) => r.id === rtId);

  // Ketua RT: langsung panel RT-nya sendiri.
  if (!isRw) {
    return (
      <>
        <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Pengurus RT" }]} title={`Pengurus ${me.rt?.code ?? "RT"}`} />
        <PageBody className="gap-5">
          <div className="flex items-center gap-3.5 border border-outline-variant px-4 py-3">
            <span className="whitespace-nowrap bg-primary px-2 py-0.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-on-primary">KETUA RT</span>
            <span className="text-sm">
              Anda dapat menambah & mengganti Sekretaris, Bendahara, dan staf, serta mengatur hak aksesnya dalam batas yang ditetapkan Admin RW. Akun Ketua RT
              diatur oleh Admin RW.
            </span>
          </div>
          {rts.isError && <ErrorState error={rts.error} onRetry={() => rts.refetch()} />}
          {rts.isPending && <ListSkeleton rows={4} label="Memuat pengurus…" />}
          {rt && <RtPanel key={rt.id} rt={rt} isRw={false} />}
        </PageBody>
      </>
    );
  }

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Kelola Admin RT" }]} title="Kelola Admin RT" />
      <PageBody className="gap-5">
        <div className="flex items-center gap-3.5 border border-outline-variant px-4 py-3">
          <span className="bg-primary px-2 py-0.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-on-primary">AKSES</span>
          <span className="text-sm">
            Admin RW mengatur semua RT dan batas hak akses tiap RT. Ketua RT dapat mengelola Sekretaris, Bendahara, dan staf di RT-nya dalam batas tersebut.
          </span>
        </div>

        {rts.isError && <ErrorState error={rts.error} onRetry={() => rts.refetch()} />}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(220px,0.7fr)_minmax(0,1.8fr)]">
          <section className="flex flex-col">
            <h2 className="m-0 border-b border-outline-variant pb-2 text-[23px]">Pengurus per RT</h2>
            {rts.isPending && <ListSkeleton rows={8} label="Memuat RT…" />}
            {rts.data?.data.map((r) => {
              const filled = OFFICERS.filter((p) => r.officers[p]).length;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRtId(r.id)}
                  aria-current={r.id === rtId}
                  className={cn(
                    "grid grid-cols-[60px_minmax(0,1fr)] items-center gap-2.5 border-b border-outline-variant/30 py-3 text-left",
                    r.id === rtId ? "bg-surface" : "hover:bg-surface-container-low",
                  )}
                >
                  <span className="pl-2.5 text-[15px] font-bold">{r.code}</span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">{r.officers.KETUA?.name ?? <span className="text-muted">Ketua belum diisi</span>}</span>
                    <span className="text-[12.5px] text-ink/60">
                      {filled}/3 pengurus{r.staffCount ? ` · ${r.staffCount} staf` : ""} · {r.householdCount} KK
                    </span>
                  </span>
                </button>
              );
            })}
          </section>

          {rt && <RtPanel key={rt.id} rt={rt} isRw />}
        </div>
      </PageBody>
    </>
  );
}

function RtPanel({ rt, isRw }: { rt: RtSummary; isRw: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  const admins = useQuery({
    queryKey: ["rt-admins", rt.id],
    queryFn: () => api<Paginated<RtAdmin>>("/rt-admins", { query: { rtId: rt.id, pageSize: 100 } }),
  });
  const matrix = useQuery({ queryKey: ["rts", rt.id, "permissions"], queryFn: () => api<PermissionMatrix>(`/rts/${rt.id}/permissions`) });
  const refresh = async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: ["rt-admins", rt.id] }), qc.invalidateQueries({ queryKey: ["rts"] })]);
  };
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Aksi gagal.");

  const holders = (p: OfficerPosition) => admins.data?.data.filter((a) => a.position === p) ?? [];
  const staff = admins.data?.data.filter((a) => a.position === "STAF") ?? [];
  // Ketua RT tidak dapat mengubah akun Ketua (wewenang Admin RW).
  const canManage = (position: RtAdmin["position"]) => isRw || position !== "KETUA";

  return (
    <section className="civic-card gap-6 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="m-0 text-[26px] tracking-[-0.02em]">{isRw ? `Admin ${rt.code}` : "Susunan pengurus"}</h2>
        <span className="text-[12.5px] text-muted">{rt.householdCount} KK terdaftar</span>
      </div>

      {/* ── Pengurus inti ── */}
      <div className="flex flex-col">
        <div className="eyebrow grid grid-cols-[110px_minmax(0,1.2fr)_minmax(0,1fr)_auto] gap-3 border-b border-outline-variant py-2">
          <span>Jabatan</span>
          <span>Nama</span>
          <span>Akun</span>
          <span />
        </div>
        {admins.isPending && <RowsSkeleton header={false} columns="110px minmax(0,1.2fr) minmax(0,1fr) 90px" rows={3} label="Memuat pengurus…" />}
        {admins.isError && <ErrorState error={admins.error} onRetry={refresh} />}
        {admins.data &&
          OFFICERS.map((pos) => {
            const list = holders(pos);
            const active = list.find((a) => a.active);
            const manageable = canManage(pos);
            return (
              <div key={pos} className="flex flex-col border-b border-outline-variant/30">
                {list.length === 0 && (
                  <div className="grid grid-cols-[110px_minmax(0,1.2fr)_minmax(0,1fr)_auto] items-center gap-3 py-3 text-sm">
                    <span className="font-extrabold">{POSITION_LABEL[pos]}</span>
                    <span className="text-muted">Belum ada akun</span>
                    <span />
                    {manageable ? (
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "create", position: pos })}>
                        + Buat akun
                      </Button>
                    ) : (
                      <span className="text-[12px] text-muted">Hubungi Admin RW</span>
                    )}
                  </div>
                )}
                {list.map((a) => (
                  <AccountRow
                    key={a.id}
                    account={a}
                    label={POSITION_LABEL[pos]}
                    menu={
                      manageable ? (
                        <AccountMenu account={a} onAction={(kind) => setDialog({ kind, account: a } as Dialog)} canActivate={!active || active.id === a.id} />
                      ) : (
                        <span className="flex items-center gap-1 text-[12px] text-muted" title="Akun Ketua RT diatur oleh Admin RW">
                          <Lock className="size-3.5" aria-hidden /> Admin RW
                        </span>
                      )
                    }
                  />
                ))}
                {manageable && list.length > 0 && !active && (
                  <div className="pb-3">
                    <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "create", position: pos })}>
                      + Buat akun {POSITION_LABEL[pos]} baru
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
      </div>

      {/* ── Staf (jabatan bebas) ── */}
      <div className="flex flex-col">
        <SectionHeader
          title="Staf & jabatan lain"
          action={
            <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "createStaff" })}>
              + Tambah staf
            </Button>
          }
        />
        <span className="py-2 text-[12.5px] text-muted">Mis. Wakil Ketua, Seksi Keamanan, atau Operator. Hak akses diatur per orang.</span>
        {admins.data && staff.length === 0 && <span className="border-b border-outline-variant/30 py-3 text-sm text-muted">Belum ada staf.</span>}
        {staff.map((a) => (
          <AccountRow
            key={a.id}
            account={a}
            label={a.title ?? "Staf"}
            detail={
              <span className="flex flex-wrap gap-1 pt-1">
                {a.permissions?.length ? (
                  a.permissions.map((p) => (
                    <Badge key={p} tone={matrix.data && !matrix.data.limit[p] ? "out" : undefined}>
                      {matrix.data?.permissions.find((x) => x.key === p)?.label ?? p}
                    </Badge>
                  ))
                ) : (
                  <span className="text-[12px] text-muted">Tanpa hak akses tambahan</span>
                )}
              </span>
            }
            menu={<AccountMenu account={a} staff onAction={(kind) => setDialog({ kind, account: a } as Dialog)} canActivate />}
            bordered
          />
        ))}
      </div>

      <PermissionMatrixEditor rtId={rt.id} matrix={matrix} isRw={isRw} />

      {/* ── Dialog ── */}
      <Modal
        open={dialog?.kind === "create" || dialog?.kind === "createStaff" || dialog?.kind === "replace" || dialog?.kind === "edit"}
        onClose={close}
        title={
          dialog?.kind === "create"
            ? `Akun ${POSITION_LABEL[dialog.position]} ${rt.code}`
            : dialog?.kind === "createStaff"
              ? `Tambah staf ${rt.code}`
              : dialog?.kind === "replace"
                ? `Ganti ${accountLabel(dialog.account)} ${rt.code}`
                : "Ubah data akun"
        }
      >
        {dialog?.kind === "replace" && (
          <p className="civic-callout civic-callout-urgent mb-4 mt-0 text-[13px]">
            Akun <strong>{dialog.account.name}</strong> akan dinonaktifkan: sesinya diputus dan tanda tangannya tidak dipakai lagi untuk surat baru.
            {dialog.account.position === "STAF" && " Nama jabatan & hak aksesnya dipindahkan ke akun baru."} Isi data pengurus pengganti di bawah.
          </p>
        )}
        {dialog?.kind === "createStaff" && matrix.data && (
          <CreateStaffForm
            matrix={matrix.data}
            onCancel={close}
            onSubmit={async (body) => {
              await api("/rt-admins", { method: "POST", body: { ...body, rtId: rt.id, position: "STAF" } });
              toast.success("Akun staf dibuat. Bagikan username & password awal kepada pemiliknya.");
              await refresh();
              close();
            }}
          />
        )}
        {(dialog?.kind === "create" || dialog?.kind === "replace" || dialog?.kind === "edit") && (
          <StaffAccountForm
            key={dialog.kind + ("account" in dialog ? dialog.account.id : dialog.position)}
            mode={dialog.kind === "edit" ? "edit" : "create"}
            defaults={
              dialog.kind === "edit" ? { ...dialog.account, email: dialog.account.email ?? "", phone: dialog.account.phone.replace(/^\+62/, "0") } : undefined
            }
            submitLabel={dialog.kind === "edit" ? "Simpan perubahan" : dialog.kind === "replace" ? "Ganti pengurus" : "Buat akun"}
            onCancel={close}
            onSubmit={async (v) => {
              if (dialog.kind === "edit") {
                await api(`/rt-admins/${dialog.account.id}`, { method: "PATCH", body: toAccountBody(v, "edit") });
                toast.success("Akun diperbarui.");
              } else if (dialog.kind === "replace") {
                await api(`/rt-admins/${dialog.account.id}/replace`, { method: "POST", body: toAccountBody(v, "create") });
                toast.success("Pengurus diganti. Bagikan username & password awal kepada pengurus baru.");
              } else {
                await api("/rt-admins", { method: "POST", body: { ...toAccountBody(v, "create"), rtId: rt.id, position: dialog.position } });
                toast.success("Akun dibuat. Bagikan username & password awal kepada pemiliknya.");
              }
              await refresh();
              close();
            }}
          />
        )}
      </Modal>

      <Modal open={dialog?.kind === "staffRole"} onClose={close} title="Jabatan & hak akses staf" size="md">
        {dialog?.kind === "staffRole" && matrix.data && (
          <StaffRoleForm
            account={dialog.account}
            matrix={matrix.data}
            onCancel={close}
            onSubmit={async (body) => {
              await api(`/rt-admins/${dialog.account.id}`, { method: "PATCH", body });
              toast.success("Jabatan & hak akses disimpan. Berlaku langsung.");
              await refresh();
              close();
            }}
          />
        )}
      </Modal>

      <Modal open={dialog?.kind === "password"} onClose={close} title="Reset password" size="sm">
        {dialog?.kind === "password" && (
          <SetPasswordForm
            onCancel={close}
            onSubmit={async (password) => {
              await api(`/rt-admins/${dialog.account.id}/password`, { method: "PUT", body: { password } });
              toast.success(`Password ${dialog.account.name} diperbarui.`);
              close();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={dialog?.kind === "toggle"}
        onClose={close}
        title={dialog?.kind === "toggle" && dialog.account.active ? "Nonaktifkan akun?" : "Aktifkan akun?"}
        confirmLabel={dialog?.kind === "toggle" && dialog.account.active ? "Nonaktifkan" : "Aktifkan"}
        danger={dialog?.kind === "toggle" && dialog.account.active}
        onConfirm={async () => {
          if (dialog?.kind !== "toggle") return;
          try {
            await api(`/rt-admins/${dialog.account.id}`, { method: "PATCH", body: { active: !dialog.account.active } });
            toast.success(dialog.account.active ? "Akun dinonaktifkan." : "Akun diaktifkan.");
            await refresh();
          } catch (e) {
            fail(e);
          }
        }}
      >
        {dialog?.kind === "toggle" &&
          (dialog.account.active
            ? `${dialog.account.name} tidak bisa masuk sampai diaktifkan kembali. Sesi yang berjalan langsung diputus.`
            : `${dialog.account.name} dapat masuk kembali dengan password terakhirnya.`)}
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onClose={close}
        title="Hapus akun?"
        confirmLabel="Hapus akun"
        danger
        onConfirm={async () => {
          if (dialog?.kind !== "delete") return;
          try {
            await api(`/rt-admins/${dialog.account.id}`, { method: "DELETE" });
            toast.success("Akun dihapus.");
            await refresh();
          } catch (e) {
            fail(e);
          }
        }}
      >
        {dialog?.kind === "delete" && (
          <>
            Akun <strong>{dialog.account.name}</strong> dihapus, sesinya diputus, dan tanda tangannya tidak dipakai lagi. Untuk pergantian pengurus, sebaiknya
            gunakan <em>Ganti pengurus</em> agar riwayatnya jelas.
          </>
        )}
      </ConfirmDialog>
    </section>
  );
}

function AccountRow({
  account: a,
  label,
  detail,
  menu,
  bordered,
}: {
  account: RtAdmin;
  label: string;
  detail?: ReactNode;
  menu: ReactNode;
  bordered?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[110px_minmax(0,1.2fr)_minmax(0,1fr)_auto] items-center gap-3 py-3 text-sm",
        bordered && "border-b border-outline-variant/30",
        !a.active && "opacity-60",
      )}
    >
      <span className="font-extrabold [overflow-wrap:anywhere]">{label}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold">
          {a.name} {!a.active && <Badge className="ml-1">Nonaktif</Badge>}
        </span>
        <span className="text-[12.5px] text-ink/60">{a.phone}</span>
        {detail}
      </span>
      <span className="font-mono text-xs text-ink/70 [overflow-wrap:anywhere]">{a.username}</span>
      {menu}
    </div>
  );
}

function AccountMenu({
  account,
  onAction,
  canActivate,
  staff,
}: {
  account: RtAdmin;
  onAction: (kind: "replace" | "edit" | "staffRole" | "password" | "toggle" | "delete") => void;
  canActivate: boolean;
  staff?: boolean;
}) {
  return (
    <ActionMenu
      label={`Aksi untuk ${account.name}`}
      items={[
        { label: "Jabatan & hak akses", onSelect: () => onAction("staffRole"), hidden: !staff },
        { label: "Ganti pengurus", onSelect: () => onAction("replace"), hidden: !account.active },
        { label: "Ubah data akun", onSelect: () => onAction("edit") },
        { label: "Reset password", onSelect: () => onAction("password") },
        { label: account.active ? "Nonaktifkan" : "Aktifkan", onSelect: () => onAction("toggle"), hidden: !account.active && !canActivate },
        { label: "Hapus akun", onSelect: () => onAction("delete"), danger: true },
      ]}
    />
  );
}

/** Pilihan hak akses staf; izin di luar batas RW tidak bisa dipilih. */
function PermissionPicker({ matrix, value, onChange }: { matrix: PermissionMatrix; value: PermissionKey[]; onChange: (v: PermissionKey[]) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-ink/70">Hak akses</span>
      {matrix.permissions.filter((p) => isPermissionShown(p.key)).map((p) => {
        const allowed = matrix.limit[p.key];
        const on = value.includes(p.key);
        return (
          <button
            key={p.key}
            type="button"
            role="checkbox"
            aria-checked={on}
            aria-label={allowed ? p.label : `${p.label} (tidak diizinkan Admin RW)`}
            disabled={!allowed}
            onClick={() => onChange(on ? value.filter((x) => x !== p.key) : [...value, p.key])}
            className={cn(
              "flex items-center gap-2.5 border px-3 py-2 text-left text-sm",
              on ? "border-outline-variant" : "border-line hover:bg-surface-container-low",
              !allowed && "opacity-50",
            )}
          >
            <span className={cn("grid size-4 flex-none place-items-center border", on ? "border-outline-variant bg-primary text-on-primary" : "border-line")}>
              {on && <Check className="size-3" />}
            </span>
            <span className="flex flex-col">
              <span className="font-semibold">{p.label}</span>
              <span className="text-[12px] text-muted">{allowed ? PERMISSION_NOTES[p.key] : "Tidak diizinkan Admin RW untuk RT ini"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CreateStaffForm({
  matrix,
  onSubmit,
  onCancel,
}: {
  matrix: PermissionMatrix;
  onSubmit: (body: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [permissions, setPermissions] = useState<PermissionKey[]>([]);
  const [titleError, setTitleError] = useState<string | null>(null);
  return (
    <StaffAccountForm
      mode="create"
      submitLabel="Buat akun staf"
      onCancel={onCancel}
      extra={
        <div className="flex flex-col gap-3.5 border-b border-line pb-4">
          <Field label="Nama jabatan" hint="Mis. Wakil Ketua, Seksi Keamanan, Operator." error={titleError ?? undefined} required>
            {(p) => <Input {...p} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="Wakil Ketua" />}
          </Field>
          <PermissionPicker matrix={matrix} value={permissions} onChange={setPermissions} />
        </div>
      }
      onSubmit={async (v) => {
        if (title.trim().length < 2) {
          setTitleError("Nama jabatan minimal 2 karakter.");
          throw new ApiError(422, "VALIDATION", "Isi nama jabatan staf.");
        }
        setTitleError(null);
        await onSubmit({ ...toAccountBody(v, "create"), title: title.trim(), permissions });
      }}
    />
  );
}

function StaffRoleForm({
  account,
  matrix,
  onSubmit,
  onCancel,
}: {
  account: RtAdmin;
  matrix: PermissionMatrix;
  onSubmit: (body: { title: string; permissions: PermissionKey[] }) => Promise<void>;
  onCancel: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState(account.title ?? "");
  // Izin yang dicabut Admin RW tidak ikut disimpan ulang.
  const [permissions, setPermissions] = useState<PermissionKey[]>((account.permissions ?? []).filter((p) => matrix.limit[p]));
  const [busy, setBusy] = useState(false);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (title.trim().length < 2) return toast.error("Nama jabatan minimal 2 karakter.");
        setBusy(true);
        try {
          await onSubmit({ title: title.trim(), permissions });
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="m-0 text-[13px] text-muted">
        <strong>{account.name}</strong> · perubahan hak akses berlaku langsung tanpa perlu login ulang.
      </p>
      <Field label="Nama jabatan" required>
        {(p) => <Input {...p} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />}
      </Field>
      <PermissionPicker matrix={matrix} value={permissions} onChange={setPermissions} />
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" loading={busy}>
          Simpan
        </Button>
      </div>
    </form>
  );
}

/**
 * Matriks hak akses: kolom "Batas RW" (diatur Admin RW), Ketua (otomatis = batas), Sekretaris & Bendahara.
 * Ketua RT dapat mengubah kolom Sekretaris & Bendahara, hanya untuk izin yang diizinkan Admin RW.
 */
function PermissionMatrixEditor({ rtId, matrix, isRw }: { rtId: string; matrix: ReturnType<typeof useQuery<PermissionMatrix>>; isRw: boolean }) {
  const toast = useToast();
  const qc = useQueryClient();
  const key = ["rts", rtId, "permissions"];

  // Perubahan langsung disimpan & langsung berlaku bagi pengurus RT (tanpa perlu login ulang).
  const toggle = useMutation({
    mutationFn: ({ column, perm, value }: { column: "limit" | "SEKRETARIS" | "BENDAHARA"; perm: PermissionKey; value: boolean }) =>
      api<PermissionMatrix>(`/rts/${rtId}/permissions`, { method: "PUT", body: { [column]: { [perm]: value } } }),
    onSuccess: (data) => {
      qc.setQueryData(key, data);
      qc.invalidateQueries({ queryKey: ["rt-admins", rtId] });
      toast.success("Hak akses disimpan.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Gagal menyimpan hak akses."),
  });

  const m = matrix.data;
  return (
    <div className="flex flex-col">
      <SectionHeader title="Hak akses" />
      <span className="py-2 text-[12.5px] text-muted">
        {isRw
          ? "Kolom Batas RW menentukan izin yang boleh dipakai di RT ini. Ketua RT otomatis mendapat semua izin dalam batas; Ketua RT mengatur Sekretaris, Bendahara & staf di dalamnya."
          : "Izin yang dimatikan Admin RW (Batas RW) tidak bisa diberikan. Kelola data warga tetap khusus Ketua & Sekretaris."}
      </span>
      <div className="overflow-x-auto">
        <div className="eyebrow grid min-w-[560px] grid-cols-[minmax(170px,1fr)_repeat(4,80px)] gap-3 border-b border-outline-variant py-2">
          <span>Izin</span>
          <span>Batas RW</span>
          <span>Ketua</span>
          {MATRIX_POSITIONS.map((p) => (
            <span key={p}>{POSITION_LABEL[p]}</span>
          ))}
        </div>
        {matrix.isPending && <RowsSkeleton header={false} columns="minmax(170px,1fr) 80px 80px 80px 80px" minWidth={560} rows={5} label="Memuat hak akses…" />}
        {matrix.isError && <ErrorState error={matrix.error} onRetry={() => matrix.refetch()} />}
        {m?.permissions.filter((perm) => isPermissionShown(perm.key)).map((perm) => (
          <div
            key={perm.key}
            className="grid min-w-[560px] grid-cols-[minmax(170px,1fr)_repeat(4,80px)] items-center gap-3 border-b border-outline-variant/30 py-2.5"
          >
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{perm.label}</span>
              <span className="text-xs text-ink/60">{PERMISSION_NOTES[perm.key]}</span>
            </span>
            <Switch
              checked={m.limit[perm.key]}
              disabled={!m.canEditLimit || toggle.isPending}
              label={`${perm.label} (batas RW)`}
              onChange={(value) => toggle.mutate({ column: "limit", perm: perm.key, value })}
            />
            <Switch checked={m.limit[perm.key]} disabled label={`${perm.label} · Ketua (ikuti batas RW)`} onChange={() => undefined} />
            {MATRIX_POSITIONS.map((pos) => (
              <Switch
                key={pos}
                checked={m.matrix[pos][perm.key] && m.limit[perm.key]}
                disabled={!m.limit[perm.key] || toggle.isPending}
                label={`${perm.label} · ${POSITION_LABEL[pos]}`}
                onChange={(value) => toggle.mutate({ column: pos, perm: perm.key, value })}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
