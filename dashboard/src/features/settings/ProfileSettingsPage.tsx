import { Link } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ImageUp } from "lucide-react";
import { useAuth } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { usePrivateImage } from "@/lib/usePrivateImage";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { ErrorState, PageBody, PageHeader, Segmented } from "@/components/ui/Page";
import { FormSkeleton, ImageSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { SettingsSection, SubHeading } from "./components";

export type RwProfile = {
  id: string;
  name: string;
  kelurahan: string;
  kecamatan: string;
  kota: string;
  kotaType: "KOTA" | "KABUPATEN";
  address: string | null;
  phone: string | null;
  email: string | null;
  hasLogo: boolean;
  hasStamp: boolean;
  kop: { title: string; region: string; contact: string };
  updatedAt: string;
};

const place = (label: string) =>
  z
    .string()
    .trim()
    .min(2, `${label} minimal 2 karakter.`)
    .max(60)
    .regex(/^[\p{L}\p{N} .,'()-]+$/u, "Hanya huruf, angka, spasi, dan tanda baca umum.");

const schema = z.object({
  name: z
    .string()
    .trim()
    .regex(/^rw\s?\d{1,3}$/i, "Format: RW diikuti nomor, mis. RW 08."),
  kelurahan: place("Kelurahan"),
  kecamatan: place("Kecamatan"),
  kota: place("Kota/kabupaten"),
  kotaType: z.enum(["KOTA", "KABUPATEN"]),
  address: z.string().trim().max(200),
  phone: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .regex(/^(\+?62|0)8[\d\s-]{7,15}$/, "Nomor HP tidak valid."),
  ]),
  email: z.union([z.literal(""), z.string().trim().email("Email tidak valid.")]),
});
type Values = z.infer<typeof schema>;

const MAX_LOGO = 1024 * 1024;

const toValues = (p: RwProfile): Values => ({
  name: p.name,
  kelurahan: p.kelurahan,
  kecamatan: p.kecamatan,
  kota: p.kota,
  kotaType: p.kotaType,
  address: p.address ?? "",
  phone: p.phone?.replace(/^\+62/, "0") ?? "",
  email: p.email ?? "",
});

/** Kop dihitung ulang di layar selagi mengetik (format sama dengan server). */
function previewKop(v: Values) {
  const num = v.name.replace(/\D/g, "").padStart(2, "0");
  const strip = (s: string, re: RegExp) => s.replace(re, "").trim();
  return {
    title: `RUKUN WARGA ${num}`,
    region: [
      `KELURAHAN ${strip(v.kelurahan, /^(kelurahan|kel\.|desa)\s+/i)}`,
      `KECAMATAN ${strip(v.kecamatan, /^(kecamatan|kec\.)\s+/i)}`,
      `${v.kotaType === "KABUPATEN" ? "KABUPATEN" : "KOTA"} ${strip(v.kota, /^(kota|kabupaten|kab\.)\s+/i)}`,
    ]
      .join(" · ")
      .toUpperCase(),
    contact: [v.address && `Sekretariat: ${v.address}`, v.phone, v.email].filter(Boolean).join(" · "),
  };
}

export function ProfileSettingsPage() {
  const profile = useQuery({ queryKey: ["settings", "profile"], queryFn: () => api<RwProfile>("/settings/profile") });
  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Setting" }, { label: "Profil RW" }]} title="Profil RW" />
      <PageBody>
        <SettingsSection title="Profil RW" description="Data ini tampil di kop surat, kepala dashboard, dan aplikasi warga.">
          {profile.isPending && <FormSkeleton fields={8} columns={2} label="Memuat profil RW…" />}
          {profile.isError && <ErrorState error={profile.error} onRetry={() => profile.refetch()} />}
          {profile.data && <ProfileForm key={profile.data.updatedAt} profile={profile.data} />}
        </SettingsSection>
      </PageBody>
    </>
  );
}

function ProfileForm({ profile }: { profile: RwProfile }) {
  const { reloadMe } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues(profile), mode: "onTouched" });
  const { errors, isSubmitting, isDirty } = form.formState;
  const values = form.watch();
  const kop = previewKop(values);
  const logo = usePrivateImage(profile.hasLogo ? "/settings/profile/logo" : null, profile.updatedAt);

  const onSaved = async (p: RwProfile) => {
    qc.setQueryData(["settings", "profile"], p);
    await reloadMe(); // nama RW & kelurahan di kepala dashboard ikut berubah
  };

  const save = form.handleSubmit(async (v) => {
    try {
      const body = { ...v, address: v.address || null, phone: v.phone || null, email: v.email || null };
      await onSaved(await api<RwProfile>("/settings/profile", { method: "PATCH", body }));
      toast.success("Profil RW disimpan.");
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Gagal menyimpan profil.";
      form.setError("root", { message: msg });
    }
  });

  const uploadLogo = useMutation({
    mutationFn: (file: File) => {
      const f = new FormData();
      f.append("file", file);
      return api<RwProfile>("/settings/profile/logo", { method: "PUT", form: f });
    },
    onSuccess: async (p) => {
      await onSaved(p);
      toast.success("Logo RW disimpan.");
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Gagal mengunggah logo."),
  });

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-5">
      {errors.root && (
        <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
          {errors.root.message}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Field label="Nama RW" error={errors.name?.message} required>
          {(p) => <Input {...p} {...form.register("name")} placeholder="RW 08" />}
        </Field>
        <Field label="Kelurahan" hint="Tanpa kata “Kelurahan”, mis. Sukamaju" error={errors.kelurahan?.message} required>
          {(p) => <Input {...p} {...form.register("kelurahan")} />}
        </Field>
        <Field label="Kecamatan" hint="Tanpa kata “Kecamatan”" error={errors.kecamatan?.message} required>
          {(p) => <Input {...p} {...form.register("kecamatan")} />}
        </Field>
        <div className="flex flex-col gap-1.5">
          <Field label="Kota / kabupaten" hint="Nama saja, mis. Depok" error={errors.kota?.message} required>
            {(p) => <Input {...p} {...form.register("kota")} />}
          </Field>
          <Segmented
            label="Jenis daerah"
            value={values.kotaType}
            onChange={(v) => form.setValue("kotaType", v, { shouldDirty: true })}
            options={[
              { value: "KOTA", label: "Kota" },
              { value: "KABUPATEN", label: "Kabupaten" },
            ]}
          />
        </div>
        <Field label="Alamat sekretariat" error={errors.address?.message} className="sm:col-span-2">
          {(p) => <Input {...p} {...form.register("address")} placeholder="mis. Balai Warga RW 08, Jl. Dahlia No. 1" />}
        </Field>
        <Field label="Nomor kontak" error={errors.phone?.message}>
          {(p) => <Input {...p} {...form.register("phone")} inputMode="tel" placeholder="08xx" />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(p) => <Input {...p} {...form.register("email")} type="email" placeholder="opsional" />}
        </Field>
      </div>

      <div className="flex flex-col gap-2">
        <SubHeading>Pratinjau kop surat</SubHeading>
        <div className="bg-white px-8 py-5 text-[#111]" style={{ fontFamily: "'Times New Roman', Times, serif" }}>
          <div className="flex flex-col items-center gap-0.5 pb-2.5 text-center" style={{ borderBottom: "3px double #111" }}>
            <span className="text-xl font-bold tracking-[0.04em]">{kop.title}</span>
            <span className="text-[13px]">{kop.region}</span>
            {kop.contact && <span className="text-[12px]">{kop.contact}</span>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <label
          className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-outline-variant/50 bg-surface p-4 text-center hover:bg-surface-container-low ${uploadLogo.isPending ? "pointer-events-none opacity-60" : ""}`}
        >
          <input
            type="file"
            accept="image/png,image/jpeg"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              if (!["image/png", "image/jpeg"].includes(f.type)) return toast.error("Logo harus berupa gambar PNG atau JPG.");
              if (f.size > MAX_LOGO) return toast.error("Ukuran logo maksimal 1 MB.");
              uploadLogo.mutate(f);
            }}
          />
          {logo.url ? (
            <img src={logo.url} alt="Logo RW" className="max-h-20 max-w-full object-contain" />
          ) : profile.hasLogo && !logo.error ? (
            <ImageSkeleton className="size-20" label="Memuat logo…" />
          ) : (
            <ImageUp className="size-6" aria-hidden />
          )}
          <span className="text-[13px] font-semibold">{profile.hasLogo ? "Ganti logo RW" : "Unggah logo RW"}</span>
          <span className="text-[12px] text-muted">PNG/JPG · maks. 1 MB</span>
        </label>
        <Link
          to="/setting/tanda-tangan"
          className="flex flex-col items-center justify-center gap-1.5 border border-dashed border-line p-4 text-center hover:bg-surface-container-low"
        >
          <span className="text-[13px] font-semibold">Cap / stempel RW</span>
          <span className="text-[12px] text-muted">{profile.hasStamp ? "Sudah diunggah" : "Belum diunggah"} · diatur di Setting → Tanda tangan →</span>
        </Link>
      </div>

      <div>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Simpan perubahan
        </Button>
      </div>
    </form>
  );
}
