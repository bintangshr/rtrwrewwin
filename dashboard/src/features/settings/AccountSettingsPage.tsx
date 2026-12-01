import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useAuth, useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateTime, roleLabel } from "@/lib/format";
import type { ActivityList, Me } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageBody, PageHeader } from "@/components/ui/Page";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { ChangePasswordForm } from "@/features/account/ChangePasswordForm";
import { SettingsSection, SubHeading, ToggleRow } from "./components";
import { activityLabel, isSensitiveActivity } from "./activityLabels";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  email: z.union([z.literal(""), z.string().trim().email("Email tidak valid.")]),
});
type ProfileValues = z.infer<typeof profileSchema>;

export function AccountSettingsPage() {
  const me = useMe();
  const { setMe } = useAuth();
  const toast = useToast();
  const [pwOpen, setPwOpen] = useState(false);

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: me.name, email: me.email ?? "" },
  });

  const save = form.handleSubmit(async (v) => {
    try {
      const updated = await api<Me>("/me", { method: "PATCH", body: { name: v.name, email: v.email || null, theme: "LIGHT" } });
      setMe(updated);
      form.reset({ name: updated.name, email: updated.email ?? "" });
      toast.success("Profil disimpan.");
    } catch (e) {
      const message = e instanceof ApiError ? e.message : "Gagal menyimpan profil.";
      if (e instanceof ApiError && e.code === "DUPLICATE") form.setError("email", { message });
      else toast.error(message);
    }
  });

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Setting" }, { label: "Akun & keamanan" }]} title="Akun & keamanan" />
      <PageBody>
        <SettingsSection title="Akun & keamanan" description="Akun pengurus yang sedang masuk.">
          <form onSubmit={save} noValidate className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3.5">
              <Field label="Nama" error={form.formState.errors.name?.message}>
                {(p) => <Input {...p} {...form.register("name")} autoComplete="name" />}
              </Field>
              <Field label="Jabatan" hint="Diatur oleh Admin RW.">
                {(p) => <Input {...p} value={roleLabel(me)} readOnly disabled />}
              </Field>
              <Field label="No. WhatsApp" hint="Dipakai untuk login; ubah lewat Admin RW.">
                {(p) => <Input {...p} value={me.phone} readOnly disabled />}
              </Field>
              <Field label="Email" error={form.formState.errors.email?.message}>
                {(p) => <Input {...p} {...form.register("email")} type="email" autoComplete="email" placeholder="opsional" />}
              </Field>
              <Field label="Username" hint="Dipakai untuk login.">
                {(p) => <Input {...p} value={me.username} readOnly disabled />}
              </Field>
            </div>
            <div className="flex gap-2">
              <Button type="submit" loading={form.formState.isSubmitting} disabled={!form.formState.isDirty}>
                Simpan perubahan
              </Button>
              <Button variant="outline" onClick={() => setPwOpen(true)}>
                Ganti password
              </Button>
            </div>
          </form>

          <div className="flex flex-col">
            <ToggleRow
              title="Verifikasi 2 langkah"
              description="Kode OTP saat masuk dari perangkat baru (segera tersedia)."
              checked={me.twoFaEnabled}
              onChange={() => undefined}
              disabled
            />
          </div>

          <ActivityLog />
        </SettingsSection>
      </PageBody>

      <Modal open={pwOpen} onClose={() => setPwOpen(false)} title="Ganti password" size="sm">
        <p className="mb-4 mt-0 text-[13px] text-muted">Setelah diganti, Anda otomatis keluar dari perangkat lain.</p>
        <ChangePasswordForm
          onDone={() => {
            setPwOpen(false);
            toast.success("Password diganti. Perangkat lain sudah dikeluarkan.");
          }}
        />
      </Modal>
    </>
  );
}

const PAGE_SIZE = 20;

/** Log aktivitas: siapa melakukan apa & kapan. Ketua/Admin RW melihat semua pengurus, lainnya aktivitas sendiri. */
function ActivityLog() {
  const activity = useInfiniteQuery({
    queryKey: ["me", "activity"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<ActivityList>("/me/activity", { query: { page: pageParam, pageSize: PAGE_SIZE } }),
    getNextPageParam: (last) => (last.meta.page * last.meta.pageSize < last.meta.total ? last.meta.page + 1 : undefined),
  });
  const items = activity.data?.pages.flatMap((p) => p.data) ?? [];
  const all = activity.data?.pages[0]?.meta.all;

  return (
    <div className="flex flex-col">
      <SubHeading>Log aktivitas</SubHeading>
      {activity.data && (
        <p className="mb-1 mt-0 text-[12.5px] text-muted">{all ? "Aktivitas semua pengurus RW & RT." : "Aktivitas akun Anda."}</p>
      )}
      {activity.isPending && <ListSkeleton rows={4} aside label="Memuat log aktivitas…" />}
      {activity.isError && <ErrorState error={activity.error} onRetry={() => activity.refetch()} />}
      {items.map((a) => (
        <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-outline-variant/30 py-3">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className={cn("text-sm font-semibold", isSensitiveActivity(a.action) && "text-secondary")}>{activityLabel(a.action)}</span>
            <span className="truncate text-[12.5px] text-ink/60">
              {a.actor ? `${a.actor.name} · ${roleLabel(a.actor)}` : "Sistem"}
            </span>
          </span>
          <span className="whitespace-nowrap text-[12.5px] text-ink/60">{formatDateTime(a.at)}</span>
        </div>
      ))}
      {activity.data && items.length === 0 && <span className="py-3.5 text-sm text-ink/60">Belum ada aktivitas.</span>}
      {activity.hasNextPage && (
        <div className="pt-3">
          <Button size="sm" variant="outline" loading={activity.isFetchingNextPage} onClick={() => activity.fetchNextPage()}>
            Muat lebih banyak
          </Button>
        </div>
      )}
    </div>
  );
}
