import { useNavigate } from "react-router";
import { useFieldArray, useForm, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, Plus, X } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { RELATION_LABEL } from "@/lib/format";
import type { HouseholdDetail, Relation, RtSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, PasswordInput, Select } from "@/components/ui/Field";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import { PageBody, PageHeader } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { newPasswordSchema } from "@/features/account/ChangePasswordForm";
import { NumberedSection } from "./shared";

/** Status hubungan untuk "anggota lain" (selain istri/suami & anak). */
const OTHER_RELATIONS = (Object.keys(RELATION_LABEL) as Relation[]).filter((r) => r !== "SPOUSE" && r !== "CHILD");

const person = z.object({ name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100) });

const digits16 = (label: string) =>
  z
    .string()
    .transform((v) => v.replace(/[\s.-]/g, ""))
    .pipe(z.string().regex(/^\d{16}$/, `${label} harus 16 digit angka.`));
const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+?62|0)8[\d\s-]{7,15}$/, "Nomor HP tidak valid (contoh: 081234567890).");

const schema = z
  .object({
    rtId: z.string(),
    headName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
    nik: digits16("NIK"),
    kkNumber: z.union([z.literal(""), digits16("No. KK")]),
    houseNo: z.string().trim().max(20),
    street: z.string().trim().max(150),
    /** Akun aplikasi dibuatkan pengurus (opsional). Tanpa ini warga mendaftar sendiri di aplikasi. */
    withAccount: z.boolean(),
    phone: z.string(),
    password: z.string(),
    spouses: z.array(person).max(4),
    children: z.array(person).max(20),
    others: z.array(person.extend({ relation: z.enum(OTHER_RELATIONS as [Relation, ...Relation[]]) })).max(20),
  })
  .superRefine((v, ctx) => {
    if (!v.withAccount) return;
    const phone = phoneSchema.safeParse(v.phone);
    if (!phone.success) ctx.addIssue({ code: "custom", path: ["phone"], message: phone.error.issues[0].message });
    const password = newPasswordSchema.safeParse(v.password);
    if (!password.success) ctx.addIssue({ code: "custom", path: ["password"], message: password.error.issues[0].message });
  });
type Values = z.input<typeof schema>;
type Output = z.output<typeof schema>;

/**
 * Pengurus menyiapkan data KK: kepala keluarga (NIK dicocokkan saat warga daftar di aplikasi), alamat & anggota keluarga (opsional).
 * Warga mendaftar sendiri di aplikasi (dihubungkan lewat NIK); pengurus juga bisa langsung membuatkan akun.
 */
export function RegisterHouseholdPage() {
  const me = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const isRw = me.role === "RW_ADMIN";
  const rts = useQuery({ queryKey: ["rts"], queryFn: () => api<{ data: RtSummary[] }>("/rts"), enabled: isRw });
  const form = useForm<Values, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues: {
      rtId: "",
      headName: "",
      nik: "",
      kkNumber: "",
      houseNo: "",
      street: "",
      withAccount: false,
      phone: "",
      password: "",
      spouses: [],
      children: [],
      others: [],
    },
    mode: "onTouched",
  });
  const { errors, isSubmitting, isDirty } = form.formState;
  const unsaved = useUnsavedChanges(isDirty);
  const values = form.watch();

  const submit = form.handleSubmit(async (v) => {
    const members = [
      ...v.spouses.map((m) => ({ ...m, relation: "SPOUSE" as Relation })),
      ...v.children.map((m) => ({ ...m, relation: "CHILD" as Relation })),
      ...v.others,
    ].map((m) => ({ name: m.name, relation: m.relation }));
    try {
      const created = await api<HouseholdDetail>("/households", {
        method: "POST",
        body: {
          ...(isRw && { rtId: v.rtId }),
          headName: v.headName,
          nik: v.nik,
          ...(v.kkNumber && { kkNumber: v.kkNumber }),
          ...(v.houseNo && { houseNo: v.houseNo }),
          ...(v.street && { street: v.street }),
          ...(v.withAccount && { phone: v.phone, password: v.password }),
          ...(members.length && { members }),
        },
      });
      await qc.invalidateQueries({ queryKey: ["households"] });
      toast.success(
        v.withAccount
          ? `${created.headName} terdaftar. Bagikan no. HP & password awal kepada warga.`
          : `${created.headName} terdaftar. Warga bisa mendaftar di aplikasi dengan NIK-nya.`,
      );
      unsaved.allowLeave();
      navigate(`/warga/${created.id}`, { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.code === "DUPLICATE") {
        const field = (e.details as { field?: string } | undefined)?.field;
        return form.setError(field === "phone" ? "phone" : "nik", { message: e.message });
      }
      form.setError("root", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });

  const memberCount = values.spouses.length + values.children.length + values.others.length;
  const checks = [
    ...(isRw ? [{ label: "RT", ok: Boolean(values.rtId) }] : []),
    { label: "Nama kepala keluarga", ok: values.headName.trim().length >= 2 },
    { label: "NIK 16 digit", ok: digits16("NIK").safeParse(values.nik).success },
    ...(values.withAccount
      ? [
          { label: "No. HP / WhatsApp", ok: phoneSchema.safeParse(values.phone).success },
          { label: "Password awal", ok: newPasswordSchema.safeParse(values.password).success },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Data Warga", to: "/warga" }, { label: "Daftarkan warga" }]} title="Daftarkan warga" />
      <PageBody>
        <form onSubmit={submit} noValidate className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(230px,260px)]">
          <div className="flex min-w-0 max-w-[860px] flex-col gap-[30px]">
            {errors.root && (
              <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
                {errors.root.message}
              </div>
            )}
            <NumberedSection
              no="01"
              title="Kepala keluarga"
              description="Data sesuai KTP & KK. NIK dicocokkan saat warga mendaftar di aplikasi. Foto KTP & status tinggal dilengkapi warga lewat aplikasi."
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label="Nama lengkap" error={errors.headName?.message} required>
                  {(p) => <Input {...p} {...form.register("headName")} autoComplete="off" />}
                </Field>
                <Field label="NIK" error={errors.nik?.message} required>
                  {(p) => (
                    <Input
                      {...p}
                      {...form.register("nik")}
                      inputMode="numeric"
                      maxLength={20}
                      placeholder="16 digit"
                      autoComplete="off"
                      className="font-mono"
                    />
                  )}
                </Field>
                <Field label="No. KK" hint="Opsional, 16 digit" error={errors.kkNumber?.message}>
                  {(p) => <Input {...p} {...form.register("kkNumber")} inputMode="numeric" maxLength={20} autoComplete="off" className="font-mono" />}
                </Field>
                {isRw ? (
                  <Field label="RT" error={errors.rtId?.message} required>
                    {(p) => (
                      <Select {...p} {...form.register("rtId")}>
                        <option value="">Pilih RT</option>
                        {(rts.data?.data ?? []).map((rt) => (
                          <option key={rt.id} value={rt.id}>
                            {rt.code}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                ) : (
                  <Field label="RT">{(p) => <Input {...p} value={me.rt?.code ?? ""} readOnly disabled />}</Field>
                )}
                <Field label="No. rumah" error={errors.houseNo?.message}>
                  {(p) => <Input {...p} {...form.register("houseNo")} autoComplete="off" placeholder="mis. A-12" />}
                </Field>
                <Field label="Jalan / gang" error={errors.street?.message}>
                  {(p) => <Input {...p} {...form.register("street")} autoComplete="off" />}
                </Field>
              </div>
            </NumberedSection>

            <NumberedSection
              no="02"
              title="Anggota keluarga"
              description="Opsional. Cukup nama & status di keluarga, tanpa NIK. Urutan anak sesuai urutan baris. Bisa juga dilengkapi warga lewat aplikasi."
            >
              <div className="flex flex-col gap-5">
                <PeopleGroup
                  title="Istri / Suami"
                  addLabel="Tambah istri/suami"
                  rowLabel={(i) => (i === 0 ? "Nama istri/suami" : `Nama istri/suami ke-${i + 1}`)}
                  name="spouses"
                  control={form.control}
                  register={form.register}
                  errors={errors}
                  max={4}
                />
                <PeopleGroup
                  title="Anak"
                  addLabel="Tambah anak"
                  rowLabel={(i) => `Anak ke-${i + 1}`}
                  name="children"
                  control={form.control}
                  register={form.register}
                  errors={errors}
                  max={20}
                />
                <PeopleGroup
                  title="Anggota lain yang serumah"
                  addLabel="Tambah anggota lain"
                  rowLabel={() => "Nama"}
                  name="others"
                  control={form.control}
                  register={form.register}
                  errors={errors}
                  max={20}
                  withRelation
                />
              </div>
            </NumberedSection>

            <NumberedSection
              no="03"
              title="Akun aplikasi warga"
              description="Biasanya warga mendaftar sendiri di aplikasi (nama, NIK, No. HP, RT, password) lalu disetujui pengurus. Buatkan akun di sini hanya bila warga perlu dibantu."
            >
              <div className="flex flex-col gap-3.5">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" {...form.register("withAccount")} className="size-4 accent-current" />
                  Buatkan akun sekarang (warga wajib ganti password saat login pertama)
                </label>
                {values.withAccount && (
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <Field label="No. HP / WhatsApp" hint="Dipakai warga untuk login aplikasi." error={errors.phone?.message} required>
                      {(p) => <Input {...p} {...form.register("phone")} inputMode="tel" placeholder="08xx" autoComplete="off" />}
                    </Field>
                    <Field label="Password awal" hint="Minimal 8 karakter, berisi huruf dan angka." error={errors.password?.message} required>
                      {(p) => <PasswordInput {...p} {...form.register("password")} autoComplete="new-password" className="font-mono" />}
                    </Field>
                  </div>
                )}
              </div>
            </NumberedSection>
          </div>

          <aside className="civic-aside sticky top-[110px] flex flex-col gap-3.5 p-5">
            <span className="border-b border-outline-variant pb-1.5 font-sans text-[22px]">Ringkasan</span>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-ink/60">Kepala keluarga</span>
              <span className="text-base font-bold">{values.headName || "–"}</span>
              <span className="text-[12.5px] text-muted">
                {1 + memberCount} jiwa
                {memberCount > 0 &&
                  ` · ${[
                    values.spouses.length && `${values.spouses.length} istri/suami`,
                    values.children.length && `${values.children.length} anak`,
                    values.others.length && `${values.others.length} lainnya`,
                  ]
                    .filter(Boolean)
                    .join(", ")}`}
              </span>
            </div>
            <div className="flex flex-col border-t border-outline-variant">
              {checks.map((c) => (
                <div
                  key={c.label}
                  className={`flex items-center gap-2 border-b border-outline-variant/30 py-[7px] text-[13px] ${c.ok ? "" : "text-muted"}`}
                >
                  {c.ok ? <CheckCircle2 className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                  <span>{c.label}</span>
                </div>
              ))}
            </div>
            <Button type="submit" loading={isSubmitting} disabled={!checks.every((c) => c.ok)} className="justify-start">
              Daftarkan warga
            </Button>
            <Button variant="outline" onClick={() => navigate("/warga")} className="justify-start">
              Batal
            </Button>
          </aside>
        </form>
      </PageBody>
      {unsaved.dialog}
    </>
  );
}

/** Daftar orang yang bisa ditambah/dihapus: nama dan status (khusus "anggota lain"). */
function PeopleGroup({
  title,
  addLabel,
  rowLabel,
  name,
  control,
  register,
  errors,
  max,
  withRelation,
}: {
  title: string;
  addLabel: string;
  /** Label isian nama per baris, mis. "Anak ke-2". */
  rowLabel: (index: number) => string;
  name: "spouses" | "children" | "others";
  control: Control<Values, unknown, Output>;
  register: UseFormRegister<Values>;
  errors: FieldErrors<Values>;
  max: number;
  withRelation?: boolean;
}) {
  const { fields, append, remove } = useFieldArray({ control, name });
  const rowErrors = errors[name];
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-bold">{title}</span>
      {fields.map((f, i) => {
        const err = (Array.isArray(rowErrors) ? rowErrors[i] : undefined) as { name?: { message?: string } } | undefined;
        return (
          <div
            key={f.id}
            className={`grid max-w-[640px] grid-cols-[minmax(0,1fr)_40px] items-start gap-2.5 ${withRelation ? "sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_40px]" : ""}`}
          >
            <Field label={rowLabel(i)} error={err?.name?.message} required>
              {(p) => <Input {...p} {...register(`${name}.${i}.name` as const)} autoComplete="off" placeholder="Nama lengkap" />}
            </Field>
            {withRelation && (
              <Field label="Status di keluarga" required>
                {(p) => (
                  <Select {...p} {...register(`others.${i}.relation` as const)}>
                    {OTHER_RELATIONS.map((r) => (
                      <option key={r} value={r}>
                        {RELATION_LABEL[r]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            <button
              type="button"
              aria-label={`Hapus ${rowLabel(i).toLowerCase()}`}
              onClick={() => remove(i)}
              className="mt-[22px] grid size-10 place-items-center border border-line hover:bg-surface-container-low"
            >
              <X className="size-4" />
            </button>
          </div>
        );
      })}
      {fields.length < max && (
        <Button
          size="sm"
          variant="outline"
          className="self-start"
          // Tipe baris berbeda per kelompok (anggota lain punya `relation`), jadi nilai awal di-cast.
          onClick={() => append((withRelation ? { name: "", relation: "PARENT" } : { name: "" }) as never)}
        >
          <Plus className="size-4" /> {addLabel}
        </Button>
      )}
    </div>
  );
}
