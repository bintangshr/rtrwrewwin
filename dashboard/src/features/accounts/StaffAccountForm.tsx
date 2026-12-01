import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { newPasswordSchema } from "@/features/account/ChangePasswordForm";

// Form akun pengurus (Admin RW / Admin RT). Aturan sama dengan validasi server.

const base = {
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._]{3,32}$/, "3–32 karakter: huruf kecil, angka, titik, garis bawah."),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?62|0)8[\d\s-]{7,15}$/, "Nomor HP tidak valid (contoh: 081234567890)."),
  email: z.union([z.literal(""), z.string().trim().email("Email tidak valid.")]),
};
const createSchema = z.object({ ...base, password: newPasswordSchema });
const editSchema = z.object(base);

export type StaffAccountValues = { name: string; username: string; phone: string; email: string; password?: string };

/**
 * `mode="create"` meminta password awal (pemilik akun wajib menggantinya saat login pertama).
 * Error duplikat dari server (username/HP/email) ditempel ke isian yang sesuai.
 */
export function StaffAccountForm({
  mode,
  defaults,
  onSubmit,
  submitLabel,
  onCancel,
  extra,
}: {
  /** Isian tambahan di atas data akun (mis. nama jabatan & izin staf). */
  extra?: ReactNode;
  mode: "create" | "edit";
  defaults?: Partial<StaffAccountValues>;
  onSubmit: (values: StaffAccountValues) => Promise<void>;
  submitLabel: string;
  onCancel: () => void;
}) {
  const form = useForm<StaffAccountValues>({
    resolver: zodResolver(mode === "create" ? createSchema : editSchema),
    defaultValues: { name: "", username: "", phone: "", email: "", password: "", ...defaults },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (v) => {
    try {
      await onSubmit(v);
    } catch (e) {
      if (e instanceof ApiError && e.code === "DUPLICATE") {
        const field = (e.details as { field?: keyof StaffAccountValues } | undefined)?.field;
        if (field && field in v) return form.setError(field, { message: e.message });
      }
      form.setError("root", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });

  return (
    <form onSubmit={submit} noValidate className="civic-card flex flex-col gap-4 p-5 md:p-6">
      {errors.root && (
        <div role="alert" className="civic-callout civic-callout-urgent text-sm">
          {errors.root.message}
        </div>
      )}
      {extra}
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="Nama lengkap" error={errors.name?.message} required className="col-span-2">
          {(p) => <Input {...p} {...form.register("name")} autoComplete="off" />}
        </Field>
        <Field label="Username" error={errors.username?.message} required>
          {(p) => <Input {...p} {...form.register("username")} autoComplete="off" placeholder="mis. budi.rw08" />}
        </Field>
        <Field label="No. HP / WhatsApp" error={errors.phone?.message} required>
          {(p) => <Input {...p} {...form.register("phone")} inputMode="tel" autoComplete="off" placeholder="0812…" />}
        </Field>
        <Field label="Email" error={errors.email?.message} className={mode === "edit" ? "col-span-2" : undefined}>
          {(p) => <Input {...p} {...form.register("email")} type="email" autoComplete="off" placeholder="opsional" />}
        </Field>
        {mode === "create" && (
          <Field label="Password awal" hint="Pemilik akun wajib menggantinya saat login pertama." error={errors.password?.message} required>
            {(p) => <PasswordInput {...p} {...form.register("password")} autoComplete="new-password" />}
          </Field>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** Ubah isian form menjadi body API (email kosong → null saat edit, dihilangkan saat buat). */
export function toAccountBody(v: StaffAccountValues, mode: "create" | "edit") {
  const body: Record<string, unknown> = { name: v.name, username: v.username, phone: v.phone };
  if (v.email) body.email = v.email;
  else if (mode === "edit") body.email = null;
  if (mode === "create") body.password = v.password;
  return body;
}

function randomTempPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length]!;
  // Pastikan ada huruf + angka (syarat server).
  return `${out}a1`;
}

/** Dialog atur password baru oleh Admin RW / reset password warga. */
export function SetPasswordForm({
  onSubmit,
  onCancel,
  hint = "Semua sesi akun ini akan dikeluarkan, dan pemiliknya wajib mengganti password saat login berikutnya.",
}: {
  onSubmit: (password: string) => Promise<void>;
  onCancel: () => void;
  hint?: string;
}) {
  const form = useForm<{ password: string }>({ resolver: zodResolver(z.object({ password: newPasswordSchema })), defaultValues: { password: "" } });
  const submit = form.handleSubmit(async (v) => {
    try {
      await onSubmit(v.password);
    } catch (e) {
      form.setError("password", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });
  const fillGenerated = () => {
    const next = randomTempPassword();
    form.setValue("password", next, { shouldValidate: true, shouldDirty: true });
    void navigator.clipboard?.writeText(next).catch(() => undefined);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="m-0 text-[13px] text-muted">{hint}</p>
      <Field label="Password baru" hint="Minimal 8 karakter, berisi huruf dan angka. Hindari spasi di ujung." error={form.formState.errors.password?.message} required>
        {(p) => <PasswordInput {...p} {...form.register("password")} autoComplete="new-password" />}
      </Field>
      <Button type="button" variant="outline" className="justify-start" onClick={fillGenerated}>
        Buat password acak & salin
      </Button>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="outline" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Simpan password
        </Button>
      </div>
    </form>
  );
}
