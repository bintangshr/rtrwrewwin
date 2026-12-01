import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { ApiError } from "@/lib/api";
import { RewwinLogo } from "@/components/brand/RewwinLogo";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";

const schema = z.object({
  identifier: z.string().trim().min(1, "Username atau nomor HP wajib diisi."),
  password: z.string().min(1, "Password wajib diisi."),
});
type Values = z.infer<typeof schema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { identifier: "", password: "" } });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const me = await login(v.identifier, v.password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(me.mustChangePassword ? "/ganti-password" : from && from !== "/login" ? from : "/", { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal masuk. Coba lagi.");
      form.setValue("password", "");
    }
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-on-surface">
      <div className="w-full max-w-lg">
        {/* Brand card */}
        <div className="relative mb-4 overflow-hidden rounded-2xl bg-surface-container-lowest p-8 shadow-md">
          <div className="pointer-events-none absolute -right-16 -top-16 size-36 rounded-full bg-primary-fixed opacity-30" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 size-36 rounded-full bg-secondary-fixed opacity-20" />
          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="mb-3 grid size-20 place-items-center rounded-full bg-white p-1 shadow-sm">
              <RewwinLogo className="size-full" />
            </div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-1 font-[family-name:var(--font-label)] text-[11px] font-medium text-on-surface-variant">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden />
              Portal Resmi Panel Pengurus
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-on-surface md:text-[28px]">Sistem Digital RW 08 Rewwin</h1>
            <p className="mt-1 text-sm text-on-surface-variant">Perumahan Wisma Waru Indah, Waru – Sidoarjo</p>
            <p className="mt-3 font-[family-name:var(--font-label)] text-xs font-semibold uppercase tracking-wide text-primary">
              Dashboard Pengurus RT &amp; RW
            </p>
          </div>
        </div>

        {/* Form card */}
        <div className="rounded-2xl bg-surface-container-lowest p-8 shadow-md">
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <div>
              <h2 className="m-0 text-xl font-bold tracking-tight">Masuk sebagai Pengurus</h2>
              <p className="mt-1 text-sm text-on-surface-variant">Gunakan username atau nomor HP yang terdaftar di sekretariat RW.</p>
            </div>
            {error && (
              <div role="alert" className="civic-callout civic-callout-urgent text-sm">
                {error}
              </div>
            )}
            <Field label="Username atau nomor HP" error={form.formState.errors.identifier?.message}>
              {(p) => <Input {...p} {...form.register("identifier")} autoComplete="username" autoFocus />}
            </Field>
            <Field label="Password" error={form.formState.errors.password?.message}>
              {(p) => (
                <div className="relative">
                  <Input {...p} {...form.register("password")} type={show ? "text" : "password"} autoComplete="current-password" className="pr-11" />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
                    aria-pressed={show}
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center text-outline hover:text-on-surface"
                  >
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              )}
            </Field>
            <Button type="submit" loading={form.formState.isSubmitting} className="mt-1 w-full">
              Masuk ke Panel Pengurus
            </Button>
            <p className="m-0 text-center text-[12.5px] text-on-surface-variant">Lupa password? Hubungi Admin RW untuk mengatur ulang.</p>
          </form>
        </div>
      </div>
    </div>
  );
}
