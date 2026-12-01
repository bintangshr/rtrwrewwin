import { useNavigate } from "react-router";
import { useAuth, useMe } from "@/auth/AuthProvider";
import { useToast } from "@/components/ui/Toast";
import { RewwinLogo } from "@/components/brand/RewwinLogo";
import { Button } from "@/components/ui/Button";
import { ChangePasswordForm } from "@/features/account/ChangePasswordForm";

/** Akun baru / setelah reset Admin RW wajib mengganti password awal sebelum memakai dashboard. */
export function ForcePasswordChangePage() {
  const me = useMe();
  const { reloadMe, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10 text-on-surface">
      <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest p-8 shadow-md">
        <div className="mb-5 flex flex-col gap-3 border-b border-outline-variant/30 pb-4">
          <RewwinLogo className="size-14" />
          <span className="font-[family-name:var(--font-label)] text-[11px] font-bold uppercase tracking-widest text-primary">Keamanan akun</span>
          <h1 className="m-0 text-2xl font-extrabold tracking-tight">Ganti password awal</h1>
        </div>
        <p className="mb-5 m-0 text-sm text-on-surface-variant">
          Halo <strong className="text-on-surface">{me.name}</strong>. Password Anda dibuat oleh Admin RW. Demi keamanan, ganti dengan password
          milik Anda sendiri sebelum melanjutkan.
        </p>
        <div className="flex flex-col gap-4">
          <ChangePasswordForm
            submitLabel="Ganti & lanjutkan"
            onDone={async () => {
              await reloadMe();
              toast.success("Password berhasil diganti.");
              navigate("/", { replace: true });
            }}
          />
          <Button
            variant="link"
            className="self-start text-[13px]"
            onClick={async () => {
              await logout();
              navigate("/login", { replace: true });
            }}
          >
            Keluar
          </Button>
        </div>
      </div>
    </div>
  );
}
