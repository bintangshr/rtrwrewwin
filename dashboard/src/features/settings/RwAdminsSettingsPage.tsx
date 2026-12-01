import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { formatDate, rwPositionLabel } from "@/lib/format";
import type { Paginated, Position, StaffAccount } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Select } from "@/components/ui/Field";
import { ActionMenu } from "@/components/ui/Menu";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageBody, PageHeader } from "@/components/ui/Page";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { Table, Td, Th, Tr } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { SetPasswordForm, StaffAccountForm, toAccountBody } from "@/features/accounts/StaffAccountForm";
import { SettingsSection } from "./components";

type RwPosition = Exclude<Position, "STAF"> | "";

/** Jabatan menentukan menu: Ketua RW / admin semua menu; Sekretaris RW surat, pengumuman & data warga; Bendahara RW keuangan. */
const POSITION_OPTIONS: { value: RwPosition; label: string; hint: string }[] = [
  { value: "KETUA", label: "Ketua RW", hint: "Semua menu. Nama & tanda tangannya dipakai di surat." },
  { value: "SEKRETARIS", label: "Sekretaris RW", hint: "Surat (periksa & sahkan a.n. Ketua RW), pengumuman RW, data warga tanpa NIK lengkap & KTP." },
  { value: "BENDAHARA", label: "Bendahara RW", hint: "Keuangan RW: iuran setoran RT, verifikasi setoran, kas & laporan." },
  { value: "KEAMANAN", label: "PIC Keamanan RW", hint: "Akun satpam, jadwal jaga, dan insiden darurat." },
  { value: "", label: "Admin (akses penuh)", hint: "Semua menu, tanpa jabatan pengurus (mis. admin teknis)." },
];

function PositionSelect({ value, onChange }: { value: RwPosition; onChange: (v: RwPosition) => void }) {
  const hint = POSITION_OPTIONS.find((o) => o.value === value)?.hint;
  return (
    <Field label="Jabatan" hint={hint}>
      {(p) => (
        <Select {...p} value={value} onChange={(e) => onChange(e.target.value as RwPosition)}>
          {POSITION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; account: StaffAccount }
  | { kind: "position"; account: StaffAccount }
  | { kind: "password"; account: StaffAccount }
  | { kind: "toggle"; account: StaffAccount }
  | { kind: "delete"; account: StaffAccount }
  | null;

export function RwAdminsSettingsPage() {
  const me = useMe();
  const toast = useToast();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [position, setPosition] = useState<RwPosition>("SEKRETARIS");
  const list = useQuery({ queryKey: ["rw-admins"], queryFn: () => api<Paginated<StaffAccount>>("/rw-admins", { query: { pageSize: 100 } }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["rw-admins"] });
  const close = () => setDialog(null);
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Aksi gagal.");

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Setting" }, { label: "Akun Admin RW" }]} title="Akun Admin RW" />
      <PageBody>
        <SettingsSection
          title="Akun Admin RW"
          description="Pengurus RW yang dapat masuk ke dashboard. Menu yang tampil mengikuti jabatan: Ketua RW semua menu, Sekretaris RW surat & pengumuman, Bendahara RW keuangan."
        >
          <div>
            <Button
              onClick={() => {
                setPosition("SEKRETARIS");
                setDialog({ kind: "create" });
              }}
            >
              <Plus className="size-4" /> Tambah Admin RW
            </Button>
          </div>
          {list.isPending && <RowsSkeleton columns="minmax(0,1.2fr) 130px 120px 130px 90px 100px 80px" rows={3} label="Memuat Admin RW…" />}
          {list.isError && <ErrorState error={list.error} onRetry={refresh} />}
          {list.data && (
            <Table framed>
              <thead>
                <tr>
                  <Th>Nama</Th>
                  <Th>Jabatan</Th>
                  <Th>Username</Th>
                  <Th>No. HP</Th>
                  <Th>Status</Th>
                  <Th>Dibuat</Th>
                  <Th className="text-right">Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((a) => {
                  const self = a.id === me.id;
                  return (
                    <Tr key={a.id}>
                      <Td>
                        <span className="font-semibold">{a.name}</span>
                        {self && <span className="text-[12px] text-secondary"> · Anda</span>}
                        {a.email && <span className="block text-[12.5px] text-muted">{a.email}</span>}
                      </Td>
                      <Td>{rwPositionLabel(a.position)}</Td>
                      <Td className="font-mono text-[13px]">{a.username}</Td>
                      <Td className="font-mono text-[13px]">{a.phone}</Td>
                      <Td>
                        <Badge>{a.active ? "Aktif" : "Nonaktif"}</Badge>
                      </Td>
                      <Td className="text-muted">{formatDate(a.createdAt)}</Td>
                      <Td>
                        <div className="flex justify-end">
                          <ActionMenu
                            label={`Aksi untuk ${a.name}`}
                            items={[
                              { label: "Ubah data akun", onSelect: () => setDialog({ kind: "edit", account: a }) },
                              {
                                label: "Ubah jabatan",
                                onSelect: () => {
                                  setPosition((a.position ?? "") as RwPosition);
                                  setDialog({ kind: "position", account: a });
                                },
                              },
                              { label: "Atur password baru", onSelect: () => setDialog({ kind: "password", account: a }), hidden: self },
                              { label: a.active ? "Nonaktifkan" : "Aktifkan", onSelect: () => setDialog({ kind: "toggle", account: a }), hidden: self },
                              { label: "Hapus akun", onSelect: () => setDialog({ kind: "delete", account: a }), danger: true, hidden: self },
                            ]}
                          />
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </SettingsSection>
      </PageBody>

      <Modal open={dialog?.kind === "create" || dialog?.kind === "edit"} onClose={close} title={dialog?.kind === "edit" ? "Ubah Admin RW" : "Tambah Admin RW"}>
        {dialog?.kind === "create" && (
          <div className="mb-4">
            <PositionSelect value={position} onChange={setPosition} />
          </div>
        )}
        {(dialog?.kind === "create" || dialog?.kind === "edit") && (
          <StaffAccountForm
            key={dialog.kind === "edit" ? dialog.account.id : "new"}
            mode={dialog.kind}
            defaults={
              dialog.kind === "edit" ? { ...dialog.account, email: dialog.account.email ?? "", phone: dialog.account.phone.replace(/^\+62/, "0") } : undefined
            }
            submitLabel={dialog.kind === "edit" ? "Simpan perubahan" : "Buat akun"}
            onCancel={close}
            onSubmit={async (v) => {
              if (dialog.kind === "edit") {
                await api(`/rw-admins/${dialog.account.id}`, { method: "PATCH", body: toAccountBody(v, "edit") });
                toast.success("Akun diperbarui.");
              } else {
                await api("/rw-admins", { method: "POST", body: { ...toAccountBody(v, "create"), ...(position && { position }) } });
                toast.success("Akun Admin RW dibuat. Bagikan username & password awal kepada pemiliknya.");
              }
              await refresh();
              close();
            }}
          />
        )}
      </Modal>

      <Modal open={dialog?.kind === "position"} onClose={close} title="Ubah jabatan" size="sm">
        {dialog?.kind === "position" && (
          <form
            className="flex flex-col gap-4"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api(`/rw-admins/${dialog.account.id}`, { method: "PATCH", body: { position: position || null } });
                toast.success(`Jabatan ${dialog.account.name}: ${rwPositionLabel(position || null)}.`);
                await refresh();
                close();
              } catch (err) {
                fail(err);
              }
            }}
          >
            <span className="text-[13px] text-muted">
              <strong>{dialog.account.name}</strong>. Menu yang tampil berubah setelah ia memuat ulang dashboard.
            </span>
            <PositionSelect value={position} onChange={setPosition} />
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button variant="outline" onClick={close}>
                Batal
              </Button>
              <Button type="submit">Simpan jabatan</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={dialog?.kind === "password"} onClose={close} title="Atur password baru" size="sm">
        {dialog?.kind === "password" && (
          <SetPasswordForm
            onCancel={close}
            onSubmit={async (password) => {
              await api(`/rw-admins/${dialog.account.id}/password`, { method: "PUT", body: { password } });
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
            await api(`/rw-admins/${dialog.account.id}`, { method: "PATCH", body: { active: !dialog.account.active } });
            toast.success(dialog.account.active ? "Akun dinonaktifkan." : "Akun diaktifkan.");
            await refresh();
          } catch (e) {
            fail(e);
          }
        }}
      >
        {dialog?.kind === "toggle" &&
          (dialog.account.active ? (
            <>
              <strong>{dialog.account.name}</strong> tidak akan bisa masuk sampai diaktifkan kembali. Sesi yang sedang berjalan langsung dikeluarkan.
            </>
          ) : (
            <>
              <strong>{dialog.account.name}</strong> dapat masuk kembali dengan password terakhirnya.
            </>
          ))}
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onClose={close}
        title="Hapus akun Admin RW?"
        confirmLabel="Hapus akun"
        danger
        onConfirm={async () => {
          if (dialog?.kind !== "delete") return;
          try {
            await api(`/rw-admins/${dialog.account.id}`, { method: "DELETE" });
            toast.success("Akun dihapus.");
            await refresh();
          } catch (e) {
            fail(e);
          }
        }}
      >
        {dialog?.kind === "delete" && (
          <>
            Akun <strong>{dialog.account.name}</strong> ({dialog.account.username}) dihapus dan tidak bisa masuk lagi. Riwayat aktivitasnya tetap tersimpan di
            log audit.
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
