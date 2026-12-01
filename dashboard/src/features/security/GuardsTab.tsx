import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paginated } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { ActionMenu } from "@/components/ui/Menu";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState } from "@/components/ui/Page";
import { RowsSkeleton } from "@/components/ui/Skeleton";
import { Table, Td, Th, Tr } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { newPasswordSchema } from "@/features/account/ChangePasswordForm";
import { SetPasswordForm } from "@/features/accounts/StaffAccountForm";
import type { Guard } from "./types";

type Dialog = { kind: "create" } | { kind: "edit"; guard: Guard } | { kind: "password"; guard: Guard } | { kind: "toggle"; guard: Guard } | { kind: "delete"; guard: Guard } | null;

/** Akun satpam: masuk lewat aplikasi pakai No. HP; dashboard tidak bisa dipakai satpam. */
export function GuardsTab({ list }: { list: UseQueryResult<Paginated<Guard>> }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["security"] });
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Aksi gagal.");

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-sm text-on-surface-variant">Satpam masuk aplikasi pakai No. HP dan password awal.</p>
        <Button onClick={() => setDialog({ kind: "create" })}>
          <Plus className="size-4" /> Tambah satpam
        </Button>
      </div>
      {list.isPending && <RowsSkeleton columns="minmax(0,1.2fr) 140px 160px 100px 110px 80px" rows={4} label="Memuat satpam…" />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.data && list.data.data.length === 0 && (
        <EmptyState title="Belum ada akun satpam">Tambahkan satpam agar bisa dijadwalkan dan menerima peringatan darurat saat bertugas.</EmptyState>
      )}
      {list.data && list.data.data.length > 0 && (
        <Table framed>
          <thead>
            <tr>
              <Th>Nama</Th>
              <Th>No. HP (login)</Th>
              <Th>Username</Th>
              <Th>Status</Th>
              <Th>Dibuat</Th>
              <Th className="text-right">Aksi</Th>
            </tr>
          </thead>
          <tbody>
            {list.data.data.map((g) => (
              <Tr key={g.id}>
                <Td>
                  <span className="font-semibold">{g.name}</span>
                  {g.mustChangePassword && <span className="block text-[12.5px] text-muted">Belum ganti password awal</span>}
                </Td>
                <Td className="font-mono text-[13px]">{g.phone.replace(/^\+62/, "0")}</Td>
                <Td className="font-mono text-[13px]">{g.username}</Td>
                <Td>
                  <Badge tone={g.active ? "done" : "out"}>{g.active ? "Aktif" : "Nonaktif"}</Badge>
                </Td>
                <Td className="text-muted">{formatDate(g.createdAt)}</Td>
                <Td>
                  <div className="flex justify-end">
                    <ActionMenu
                      label={`Aksi untuk ${g.name}`}
                      items={[
                        { label: "Ubah data", onSelect: () => setDialog({ kind: "edit", guard: g }) },
                        { label: "Atur password baru", onSelect: () => setDialog({ kind: "password", guard: g }) },
                        { label: g.active ? "Nonaktifkan" : "Aktifkan", onSelect: () => setDialog({ kind: "toggle", guard: g }) },
                        { label: "Hapus akun", onSelect: () => setDialog({ kind: "delete", guard: g }), danger: true },
                      ]}
                    />
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}

      <Modal open={dialog?.kind === "create" || dialog?.kind === "edit"} onClose={close} title={dialog?.kind === "edit" ? "Ubah data satpam" : "Tambah satpam"}>
        {(dialog?.kind === "create" || dialog?.kind === "edit") && (
          <GuardForm
            key={dialog.kind === "edit" ? dialog.guard.id : "new"}
            guard={dialog.kind === "edit" ? dialog.guard : null}
            onCancel={close}
            onSaved={async (message) => {
              toast.success(message);
              await refresh();
              close();
            }}
          />
        )}
      </Modal>

      <Modal open={dialog?.kind === "password"} onClose={close} title="Atur password baru" size="sm">
        {dialog?.kind === "password" && (
          <SetPasswordForm
            hint="Satpam dikeluarkan dari aplikasi dan wajib mengganti password ini saat masuk lagi. Sampaikan password langsung ke satpam."
            onCancel={close}
            onSubmit={async (password) => {
              await api(`/security/guards/${dialog.guard.id}/password`, { method: "PUT", body: { password } });
              toast.success(`Password ${dialog.guard.name} diperbarui.`);
              close();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={dialog?.kind === "toggle"}
        onClose={close}
        title={dialog?.kind === "toggle" && dialog.guard.active ? "Nonaktifkan satpam?" : "Aktifkan satpam?"}
        confirmLabel={dialog?.kind === "toggle" && dialog.guard.active ? "Nonaktifkan" : "Aktifkan"}
        danger={dialog?.kind === "toggle" && dialog.guard.active}
        onConfirm={async () => {
          if (dialog?.kind !== "toggle") return;
          try {
            await api(`/security/guards/${dialog.guard.id}`, { method: "PATCH", body: { active: !dialog.guard.active } });
            toast.success(dialog.guard.active ? "Satpam dinonaktifkan." : "Satpam diaktifkan.");
            await refresh();
          } catch (e) {
            fail(e);
          }
        }}
      >
        {dialog?.kind === "toggle" &&
          (dialog.guard.active ? (
            <>
              <strong>{dialog.guard.name}</strong> langsung keluar dari aplikasi, tidak menerima peringatan darurat, dan tidak tampil ke warga walau masih
              terjadwal.
            </>
          ) : (
            <>
              <strong>{dialog.guard.name}</strong> dapat masuk kembali dengan password terakhirnya.
            </>
          ))}
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onClose={close}
        title="Hapus akun satpam?"
        confirmLabel="Hapus akun"
        danger
        onConfirm={async () => {
          if (dialog?.kind !== "delete") return;
          try {
            await api(`/security/guards/${dialog.guard.id}`, { method: "DELETE" });
            toast.success("Akun satpam dihapus.");
            await refresh();
          } catch (e) {
            fail(e);
          }
        }}
      >
        {dialog?.kind === "delete" && (
          <>
            Akun <strong>{dialog.guard.name}</strong> dihapus dan jadwal jaganya yang belum dimulai ikut dibatalkan. Riwayat jaga dan darurat yang pernah ia
            tangani tetap tersimpan.
          </>
        )}
      </ConfirmDialog>
    </section>
  );
}

const base = {
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?62|0)8[\d\s-]{7,15}$/, "Nomor HP tidak valid (contoh: 081234567890)."),
  username: z.union([z.literal(""), z.string().trim().toLowerCase().regex(/^[a-z0-9._]{3,32}$/, "3–32 karakter: huruf kecil, angka, titik, garis bawah.")]),
};
type Values = { name: string; phone: string; username: string; password?: string };

function GuardForm({ guard, onCancel, onSaved }: { guard: Guard | null; onCancel: () => void; onSaved: (message: string) => Promise<void> }) {
  const form = useForm<Values>({
    resolver: zodResolver(guard ? z.object(base) : z.object({ ...base, password: newPasswordSchema })),
    defaultValues: { name: guard?.name ?? "", phone: guard?.phone.replace(/^\+62/, "0") ?? "", username: guard?.username ?? "", password: "" },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (v) => {
    try {
      if (guard) {
        await api(`/security/guards/${guard.id}`, { method: "PATCH", body: { name: v.name, phone: v.phone, ...(v.username && { username: v.username }) } });
        await onSaved("Data satpam diperbarui.");
      } else {
        await api("/security/guards", { method: "POST", body: { name: v.name, phone: v.phone, password: v.password, ...(v.username && { username: v.username }) } });
        await onSaved("Akun satpam dibuat. Sampaikan No. HP & password awal kepada satpam.");
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "DUPLICATE") {
        const field = (e.details as { field?: keyof Values } | undefined)?.field;
        if (field && field in v) return form.setError(field, { message: e.message });
      }
      form.setError("root", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {errors.root && (
        <div role="alert" className="civic-callout civic-callout-urgent text-sm">
          {errors.root.message}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="Nama lengkap" error={errors.name?.message} required className="sm:col-span-2">
          {(p) => <Input {...p} {...form.register("name")} autoComplete="off" />}
        </Field>
        <Field label="No. HP / WhatsApp" hint="Dipakai untuk masuk aplikasi & ditampilkan ke warga saat bertugas." error={errors.phone?.message} required>
          {(p) => <Input {...p} {...form.register("phone")} inputMode="tel" autoComplete="off" placeholder="0812…" />}
        </Field>
        <Field label="Username" hint={guard ? undefined : "Opsional. Kosongkan untuk dibuat dari No. HP."} error={errors.username?.message}>
          {(p) => <Input {...p} {...form.register("username")} autoComplete="off" placeholder="mis. satpam.budi" />}
        </Field>
        {!guard && (
          <Field label="Password awal" hint="Satpam wajib menggantinya saat login pertama." error={errors.password?.message} required className="sm:col-span-2">
            {(p) => <PasswordInput {...p} {...form.register("password")} autoComplete="new-password" />}
          </Field>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {guard ? "Simpan perubahan" : "Buat akun"}
        </Button>
      </div>
    </form>
  );
}
