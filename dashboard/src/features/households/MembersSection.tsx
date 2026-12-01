import { useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatDateOnly, RELATION_LABEL } from "@/lib/format";
import type { HouseholdDetail, Relation } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { NumberedSection } from "./shared";

const RELATIONS = Object.keys(RELATION_LABEL) as Relation[];

const schema = z.object({
  members: z
    .array(
      z.object({
        name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
        relation: z.enum(RELATIONS as [Relation, ...Relation[]]),
        dob: z.string(),
      }),
    )
    .max(30, "Maksimal 30 anggota."),
});
type Values = z.infer<typeof schema>;

/** Anggota keluarga: dicatat TANPA NIK. */
export function MembersSection({ household: h, editable, onSaved }: { household: HouseholdDetail; editable: boolean; onSaved: (h: HouseholdDetail) => void }) {
  const [editing, setEditing] = useState(false);
  const toValues = (): Values => ({ members: h.members.map((m) => ({ name: m.name, relation: m.relation, dob: m.dob ?? "" })) });
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: toValues() });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "members" });
  const { errors, isSubmitting } = form.formState;

  const save = form.handleSubmit(async (v) => {
    try {
      const body = { members: v.members.map((m) => ({ name: m.name, relation: m.relation, ...(m.dob && { dob: m.dob }) })) };
      onSaved(await api<HouseholdDetail>(`/households/${h.id}/members`, { method: "PUT", body }));
      setEditing(false);
    } catch (e) {
      form.setError("root", { message: e instanceof ApiError ? e.message : "Gagal menyimpan." });
    }
  });

  return (
    <NumberedSection
      no="02"
      title="Anggota keluarga"
      description="Istri/suami, anak, dan yang tinggal serumah. Dicatat tanpa NIK."
      action={
        editable && !editing ? (
          <Button size="sm" variant="outline" onClick={() => (form.reset(toValues()), setEditing(true))}>
            Ubah
          </Button>
        ) : undefined
      }
    >
      {!editing ? (
        h.members.length === 0 ? (
          <span className="text-sm text-muted">Belum ada anggota keluarga yang dicatat.</span>
        ) : (
          <div className="flex flex-col">
            {h.members.map((m, i) => (
              <div
                key={m.id}
                className="grid grid-cols-[28px_minmax(0,1fr)_140px_120px] items-center gap-3 border-b border-outline-variant/30 py-2.5 text-sm"
              >
                <span className="font-mono text-xs text-ink/60">{String(i + 1).padStart(2, "0")}</span>
                <span className="font-semibold">{m.name}</span>
                <span>{m.childNo ? `Anak ke-${m.childNo}` : RELATION_LABEL[m.relation]}</span>
                <span className="text-muted">{m.dob ? formatDateOnly(m.dob) : "–"}</span>
              </div>
            ))}
          </div>
        )
      ) : (
        <form onSubmit={save} noValidate className="flex flex-col gap-3">
          {errors.root && (
            <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
              {errors.root.message}
            </div>
          )}
          {fields.length === 0 && <span className="text-sm text-muted">Belum ada anggota. Tambahkan di bawah.</span>}
          {fields.map((f, i) => (
            <div key={f.id} className="grid grid-cols-[28px_minmax(0,1fr)_170px_150px_36px] items-end gap-3 bg-surface p-3">
              <span className="pb-2.5 font-mono text-xs text-ink/60">{String(i + 1).padStart(2, "0")}</span>
              <Field label="Nama lengkap" error={errors.members?.[i]?.name?.message}>
                {(p) => <Input {...p} {...form.register(`members.${i}.name`)} />}
              </Field>
              <Field label="Hubungan">
                {(p) => (
                  <Select {...p} {...form.register(`members.${i}.relation`)}>
                    {RELATIONS.map((r) => (
                      <option key={r} value={r}>
                        {RELATION_LABEL[r]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Tanggal lahir">{(p) => <Input {...p} {...form.register(`members.${i}.dob`)} type="date" />}</Field>
              <button type="button" onClick={() => remove(i)} aria-label={`Hapus anggota ${i + 1}`} className="grid size-10 place-items-center hover:bg-surface-container-low">
                <X className="size-4" />
              </button>
            </div>
          ))}
          <div>
            <Button size="sm" variant="ghost" onClick={() => append({ name: "", relation: fields.length ? "CHILD" : "SPOUSE", dob: "" })}>
              <Plus className="size-4" /> Tambah anggota keluarga
            </Button>
          </div>
          <div className="flex gap-2 border-t border-line pt-3">
            <Button type="submit" loading={isSubmitting}>
              Simpan anggota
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
