import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

/** Aturan sama dengan server: min. 8 karakter, ada huruf & angka (spasi ujung dibuang). */
export const newPasswordSchema = z
  .string()
  .trim()
  .min(8, "Minimal 8 karakter.")
  .max(128, "Maksimal 128 karakter.")
  .regex(/[A-Za-z]/, "Harus mengandung huruf.")
  .regex(/\d/, "Harus mengandung angka.");

const schema = z
  .object({
    currentPassword: z.string().min(1, "Password lama wajib diisi."),
    newPassword: newPasswordSchema,
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Konfirmasi tidak sama." })
  .refine((v) => v.newPassword !== v.currentPassword, { path: ["newPassword"], message: "Harus berbeda dari password lama." });
type Values = z.infer<typeof schema>;

export function ChangePasswordForm({ onDone, submitLabel = "Simpan password" }: { onDone: () => void; submitLabel?: string }) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { currentPassword: "", newPassword: "", confirm: "" } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (v) => {
    try {
      await api("/me/password", { method: "PUT", body: { currentPassword: v.currentPassword, newPassword: v.newPassword } });
      form.reset();
      onDone();
    } catch (e) {
      const message = e instanceof ApiError ? e.message : "Gagal menyimpan password.";
      if (e instanceof ApiError && e.code === "WRONG_PASSWORD") form.setError("currentPassword", { message });
      else form.setError("root", { message });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-4">
      {errors.root && (
        <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
          {errors.root.message}
        </div>
      )}
      <Field label="Password lama" error={errors.currentPassword?.message} required>
        {(p) => <Input {...p} {...form.register("currentPassword")} type="password" autoComplete="current-password" />}
      </Field>
      <Field label="Password baru" hint="Minimal 8 karakter, berisi huruf dan angka." error={errors.newPassword?.message} required>
        {(p) => <Input {...p} {...form.register("newPassword")} type="password" autoComplete="new-password" />}
      </Field>
      <Field label="Ulangi password baru" error={errors.confirm?.message} required>
        {(p) => <Input {...p} {...form.register("confirm")} type="password" autoComplete="new-password" />}
      </Field>
      <div>
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
