import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDateOnly } from "@/lib/format";
import type { HouseholdDetail } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { FormSkeleton } from "@/components/ui/Skeleton";
import { InfoItem, NumberedSection } from "./shared";

const schema = z.object({
  headName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  /** Kosong = belum ada akun (tidak dikirim). */
  phone: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .regex(/^(\+?62|0)8[\d\s-]{7,15}$/, "Nomor HP tidak valid."),
  ]),
  /** Kosong = tidak diubah. Hanya bisa diisi selama warga belum punya akun aplikasi. */
  nik: z.union([
    z.literal(""),
    z
      .string()
      .transform((v) => v.replace(/[\s.-]/g, ""))
      .pipe(z.string().regex(/^\d{16}$/, "NIK harus 16 digit angka.")),
  ]),
  kkNumber: z.union([
    z.literal(""),
    z
      .string()
      .transform((v) => v.replace(/[\s.-]/g, ""))
      .pipe(z.string().regex(/^\d{16}$/, "No. KK harus 16 digit angka.")),
  ]),
  headDob: z.string(),
  job: z.string().trim().max(100),
});
type Values = z.input<typeof schema>;

export function HeadSection({
  household: h,
  editable,
  canReveal,
  onSaved,
}: {
  household: HouseholdDetail;
  editable: boolean;
  canReveal: boolean;
  onSaved: (h: HouseholdDetail) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [reveal, setReveal] = useState(false);
  const nikEditable = !h.account; // NIK dipakai untuk mencocokkan pendaftaran & login
  const defaults: Values = {
    headName: h.headName,
    phone: h.phone?.replace(/^\+62/, "0") ?? "",
    nik: "",
    kkNumber: "",
    headDob: h.headDob ?? "",
    job: h.job ?? "",
  };
  const form = useForm<Values, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema), defaultValues: defaults });
  const { errors, isSubmitting, dirtyFields } = form.formState;

  const save = form.handleSubmit(async (v) => {
    // Kirim hanya isian yang berubah; NIK / No. KK kosong berarti tidak diubah.
    const body: Record<string, unknown> = {};
    if (dirtyFields.headName) body.headName = v.headName;
    if (dirtyFields.phone && v.phone) body.phone = v.phone;
    if (v.nik && nikEditable) body.nik = v.nik;
    if (v.kkNumber) body.kkNumber = v.kkNumber;
    if (dirtyFields.headDob) body.headDob = v.headDob || null;
    if (dirtyFields.job) body.job = v.job || null;
    if (!Object.keys(body).length) return setEditing(false);
    try {
      const updated = await api<HouseholdDetail>(`/households/${h.id}`, { method: "PATCH", body });
      onSaved(updated);
      setEditing(false);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Gagal menyimpan.";
      if (e instanceof ApiError && e.code === "DUPLICATE") form.setError(/NIK/.test(msg) ? "nik" : "phone", { message: msg });
      else form.setError("root", { message: msg });
    }
  });

  return (
    <NumberedSection
      no="01"
      title="Kepala keluarga"
      description="Data sesuai KTP & Kartu Keluarga"
      action={
        editable && !editing ? (
          <Button size="sm" variant="outline" onClick={() => (form.reset(defaults), setEditing(true))}>
            Ubah
          </Button>
        ) : undefined
      }
    >
      {!editing ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <InfoItem label="Nama lengkap">{h.headName}</InfoItem>
          <InfoItem label="NIK" mono>
            <span className="inline-flex items-center gap-2">
              {h.nikMasked}
              {canReveal && (
                <button type="button" onClick={() => setReveal(true)} className="inline-flex items-center gap-1 font-sans text-xs text-primary underline">
                  <Eye className="size-3.5" /> lihat lengkap
                </button>
              )}
            </span>
          </InfoItem>
          <InfoItem label="No. Kartu Keluarga" mono>
            {h.kkNumberMasked}
          </InfoItem>
          <InfoItem label="Tanggal lahir">{h.headDob ? formatDateOnly(h.headDob) : null}</InfoItem>
          <InfoItem label="No. HP / WhatsApp" mono>
            {h.phone ?? <span className="font-sans text-muted">diisi warga saat daftar di aplikasi</span>}
          </InfoItem>
          <InfoItem label="Pekerjaan">{h.job}</InfoItem>
        </div>
      ) : (
        <form onSubmit={save} noValidate className="flex flex-col gap-3.5">
          {errors.root && (
            <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
              {errors.root.message}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Field label="Nama lengkap" error={errors.headName?.message} required>
              {(p) => <Input {...p} {...form.register("headName")} />}
            </Field>
            {nikEditable ? (
              <Field
                label="NIK"
                hint={`Tersimpan: ${h.nikMasked}. Kosongkan bila tidak diubah. Terkunci setelah warga punya akun aplikasi.`}
                error={errors.nik?.message}
              >
                {(p) => <Input {...p} {...form.register("nik")} inputMode="numeric" maxLength={20} placeholder="16 digit" className="font-mono" />}
              </Field>
            ) : (
              <Field label="NIK" hint="Terkunci karena akun aplikasi sudah aktif. Lepas akun terlebih dahulu bila NIK salah.">
                {(p) => <Input {...p} value={h.nikMasked} readOnly disabled className="font-mono" />}
              </Field>
            )}
            <Field
              label="No. Kartu Keluarga"
              hint={h.kkNumberMasked ? `Tersimpan: ${h.kkNumberMasked}. Kosongkan bila tidak diubah.` : "16 digit"}
              error={errors.kkNumber?.message}
            >
              {(p) => <Input {...p} {...form.register("kkNumber")} inputMode="numeric" maxLength={20} className="font-mono" />}
            </Field>
            <Field label="Tanggal lahir">{(p) => <Input {...p} {...form.register("headDob")} type="date" />}</Field>
            {h.account ? (
              <Field label="No. HP / WhatsApp" hint="Juga dipakai warga untuk login." error={errors.phone?.message} required>
                {(p) => <Input {...p} {...form.register("phone")} inputMode="tel" />}
              </Field>
            ) : (
              <Field label="No. HP / WhatsApp" hint="Diisi warga sendiri saat daftar di aplikasi.">
                {(p) => <Input {...p} value="" placeholder="belum ada" readOnly disabled />}
              </Field>
            )}
            <Field label="Pekerjaan" error={errors.job?.message}>
              {(p) => <Input {...p} {...form.register("job")} />}
            </Field>
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={isSubmitting}>
              Simpan
            </Button>
            <Button variant="outline" onClick={() => setEditing(false)}>
              Batal
            </Button>
          </div>
        </form>
      )}

      <Modal open={reveal} onClose={() => setReveal(false)} title="Identitas lengkap" size="sm">
        {reveal && <IdentityView id={h.id} />}
      </Modal>
    </NumberedSection>
  );
}

function IdentityView({ id }: { id: string }) {
  // Setiap akses tercatat di audit log; data sensitif tidak disimpan di cache setelah dialog ditutup.
  const identity = useQuery({
    queryKey: ["households", id, "identity"],
    queryFn: () => api<{ nik: string; kkNumber: string | null }>(`/households/${id}/identity`),
    staleTime: Infinity,
    gcTime: 0,
  });
  if (identity.isError) {
    return <p className="m-0 text-sm text-secondary">{identity.error instanceof ApiError ? identity.error.message : "Gagal memuat identitas."}</p>;
  }
  const data = identity.data;
  if (!data) return <FormSkeleton fields={2} columns={2} label="Memuat identitas…" />;
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-[12.5px] text-muted">Akses ke data ini tercatat di log audit. Jangan bagikan ke pihak lain.</p>
      <InfoItem label="NIK" mono>
        {data.nik}
      </InfoItem>
      <InfoItem label="No. Kartu Keluarga" mono>
        {data.kkNumber}
      </InfoItem>
    </div>
  );
}
