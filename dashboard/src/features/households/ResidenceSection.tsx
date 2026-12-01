import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateOnly } from "@/lib/format";
import type { HouseholdDetail, ResidenceStatus } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { InfoItem, NumberedSection, RESIDENCE_LABEL } from "./shared";

const schema = z
  .object({
    houseNo: z.string().trim().min(1, "No. rumah wajib diisi.").max(20),
    street: z.string().trim().max(150),
    residenceStatus: z.enum(["OWNED", "RENTED"], "Pilih status tempat tinggal."),
    ownerName: z.string().trim(),
    ownerPhone: z.string().trim(),
    startDate: z.string(),
    endDate: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.residenceStatus !== "RENTED") return;
    if (v.ownerName.length < 2) ctx.addIssue({ code: "custom", path: ["ownerName"], message: "Nama pemilik wajib diisi." });
    if (!v.endDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Tanggal berakhir kontrak wajib diisi." });
    if (v.startDate && v.endDate && v.startDate > v.endDate) ctx.addIssue({ code: "custom", path: ["endDate"], message: "Harus setelah tanggal mulai." });
    if (v.ownerPhone && !/^(\+?62|0)8[\d\s-]{7,15}$/.test(v.ownerPhone))
      ctx.addIssue({ code: "custom", path: ["ownerPhone"], message: "Nomor HP tidak valid." });
  });
type Values = z.input<typeof schema>;

const OPTIONS: { value: ResidenceStatus; label: string; note: string }[] = [
  { value: "OWNED", label: "Milik sendiri", note: "Rumah milik kepala keluarga" },
  { value: "RENTED", label: "Kontrak / sewa", note: "Wajib isi data pemilik & masa kontrak" },
];

export function ResidenceSection({
  household: h,
  editable,
  onSaved,
}: {
  household: HouseholdDetail;
  editable: boolean;
  onSaved: (h: HouseholdDetail) => void;
}) {
  const [editing, setEditing] = useState(false);
  const toValues = (): Values => ({
    houseNo: h.houseNo ?? "",
    street: h.street ?? "",
    residenceStatus: (h.residenceStatus ?? undefined) as ResidenceStatus,
    ownerName: h.rental?.ownerName ?? "",
    ownerPhone: h.rental?.ownerPhone?.replace(/^\+62/, "0") ?? "",
    startDate: h.rental?.startDate ?? "",
    endDate: h.rental?.endDate ?? "",
  });
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues() });
  const { errors, isSubmitting } = form.formState;
  const status = form.watch("residenceStatus");

  const save = form.handleSubmit(async (v) => {
    const body = {
      houseNo: v.houseNo,
      street: v.street || null,
      residenceStatus: v.residenceStatus,
      rental:
        v.residenceStatus === "RENTED"
          ? { ownerName: v.ownerName, ...(v.ownerPhone && { ownerPhone: v.ownerPhone }), ...(v.startDate && { startDate: v.startDate }), endDate: v.endDate }
          : null,
    };
    try {
      onSaved(await api<HouseholdDetail>(`/households/${h.id}`, { method: "PATCH", body }));
      setEditing(false);
    } catch (e) {
      form.setError("root", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });

  return (
    <NumberedSection
      no="03"
      title="Tempat tinggal"
      action={
        editable && !editing ? (
          <Button size="sm" variant="outline" onClick={() => (form.reset(toValues()), setEditing(true))}>
            Ubah
          </Button>
        ) : undefined
      }
    >
      {!editing ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <InfoItem label="RT">{h.rt.code}</InfoItem>
            <InfoItem label="No. rumah">{h.houseNo}</InfoItem>
            <InfoItem label="Jalan / gang">{h.street}</InfoItem>
            <InfoItem label="Status tempat tinggal">{h.residenceStatus ? RESIDENCE_LABEL[h.residenceStatus] : null}</InfoItem>
          </div>
          {h.rental && (
            <div className="grid grid-cols-1 gap-4 bg-surface p-3.5 sm:grid-cols-2">
              <InfoItem label="Pemilik rumah">{h.rental.ownerName}</InfoItem>
              <InfoItem label="No. HP pemilik" mono>
                {h.rental.ownerPhone}
              </InfoItem>
              <InfoItem label="Kontrak mulai">{h.rental.startDate ? formatDateOnly(h.rental.startDate) : null}</InfoItem>
              <InfoItem label="Kontrak berakhir">{formatDateOnly(h.rental.endDate)}</InfoItem>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={save} noValidate className="flex flex-col gap-3.5">
          {errors.root && (
            <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
              {errors.root.message}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[110px_160px_minmax(0,1fr)]">
            <Field label="RT">{(p) => <Input {...p} value={h.rt.code} readOnly disabled />}</Field>
            <Field label="No. rumah" error={errors.houseNo?.message} required>
              {(p) => <Input {...p} {...form.register("houseNo")} />}
            </Field>
            <Field label="Jalan / gang">{(p) => <Input {...p} {...form.register("street")} />}</Field>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-xs text-ink/70">
              Status tempat tinggal <span className="text-secondary">*</span>
            </legend>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2.5">
              {OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className={cn(
                    "grid cursor-pointer grid-cols-[18px_minmax(0,1fr)] items-start gap-3 border px-4 py-3.5",
                    status === o.value ? "border-outline-variant bg-surface" : "border-line hover:bg-surface-container-low",
                  )}
                >
                  <input type="radio" value={o.value} {...form.register("residenceStatus")} className="mt-1 size-4 accent-[var(--ink)]" />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-bold">{o.label}</span>
                    <span className="text-[12.5px] text-ink/60">{o.note}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.residenceStatus && <span className="text-[12.5px] text-secondary">{errors.residenceStatus.message}</span>}
          </fieldset>
          {status === "RENTED" && (
            <div className="grid grid-cols-1 gap-3.5 bg-surface p-3.5 sm:grid-cols-2">
              <Field label="Nama pemilik rumah" error={errors.ownerName?.message} required>
                {(p) => <Input {...p} {...form.register("ownerName")} />}
              </Field>
              <Field label="No. HP pemilik" error={errors.ownerPhone?.message}>
                {(p) => <Input {...p} {...form.register("ownerPhone")} inputMode="tel" />}
              </Field>
              <Field label="Kontrak mulai">{(p) => <Input {...p} {...form.register("startDate")} type="date" />}</Field>
              <Field label="Kontrak berakhir" error={errors.endDate?.message} required>
                {(p) => <Input {...p} {...form.register("endDate")} type="date" />}
              </Field>
            </div>
          )}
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
    </NumberedSection>
  );
}
