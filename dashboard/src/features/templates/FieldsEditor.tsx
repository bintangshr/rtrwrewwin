import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertTriangle } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { LetterTemplate, TemplateField } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { SectionHeader } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";

const schema = z.object({
  fields: z.array(
    z.object({
      key: z.string(),
      label: z.string().trim().min(2, "Label minimal 2 karakter.").max(80),
      required: z.boolean(),
      type: z.enum(["text", "textarea", "date", "number"]),
      maxLength: z.union([z.literal(""), z.coerce.number().int().min(1, "Min. 1").max(2000, "Maks. 2000")]),
    }),
  ),
});
type Values = z.input<typeof schema>;

const TYPE_LABEL = { text: "Teks singkat", textarea: "Paragraf", date: "Tanggal", number: "Angka" } as const;

const toValues = (fields: TemplateField[]): Values => ({ fields: fields.map((f) => ({ ...f, maxLength: f.maxLength ?? "" })) });

/** Variabel di luar daftar standar menjadi isian yang diisi warga saat mengajukan surat. */
export function FieldsEditor({ template, onSaved }: { template: LetterTemplate; onSaved: (t: LetterTemplate) => void }) {
  const toast = useToast();
  const form = useForm<Values, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema), defaultValues: toValues(template.fields) });
  const { fields } = useFieldArray({ control: form.control, name: "fields" });
  const { errors, isSubmitting, isDirty } = form.formState;

  // Isi template berubah → daftar isian dari server juga berubah.
  useEffect(() => form.reset(toValues(template.fields)), [template.fields, form]);

  const save = form.handleSubmit(async (v) => {
    try {
      const body = { fields: v.fields.map((f) => ({ key: f.key, label: f.label, required: f.required, type: f.type, ...(f.maxLength !== "" && { maxLength: f.maxLength }) })) };
      onSaved(await api<LetterTemplate>(`/letter-templates/${template.id}`, { method: "PATCH", body }));
      toast.success("Isian warga disimpan.");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menyimpan isian.");
    }
  });

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title="Isian yang diisi warga" />
      {template.warnings.map((w) => (
        <div key={w} className="civic-callout civic-callout-urgent flex items-start gap-2 text-[13px]">
          <AlertTriangle className="mt-0.5 size-4 flex-none" aria-hidden /> {w}
        </div>
      ))}
      <p className="m-0 text-[13px] text-muted">
        Variabel standar ({template.standardVariables.map((v) => `[${v}]`).join(" ") || "–"}) terisi otomatis. Variabel lain di bawah ini muncul sebagai kolom isian
        di aplikasi warga.
      </p>
      {fields.length === 0 ? (
        <span className="text-sm text-muted">Template ini tidak memiliki isian tambahan.</span>
      ) : (
        <form onSubmit={save} noValidate className="flex flex-col gap-2.5">
          {fields.map((f, i) => (
            <div key={f.id} className="civic-card grid grid-cols-1 items-end gap-3 p-3 xl:grid-cols-[130px_minmax(0,1fr)_140px_100px_90px]">
              <span className="pb-2.5 font-mono text-[13px]">[{f.key}]</span>
              <Field label="Label untuk warga" error={errors.fields?.[i]?.label?.message}>
                {(p) => <Input {...p} {...form.register(`fields.${i}.label`)} />}
              </Field>
              <Field label="Tipe">
                {(p) => (
                  <Select {...p} {...form.register(`fields.${i}.type`)}>
                    {Object.entries(TYPE_LABEL).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Maks. huruf" error={errors.fields?.[i]?.maxLength?.message}>
                {(p) => <Input {...p} {...form.register(`fields.${i}.maxLength`)} inputMode="numeric" placeholder="–" />}
              </Field>
              <label className="flex min-h-10 items-center gap-2 text-[13px]">
                <input type="checkbox" {...form.register(`fields.${i}.required`)} className="size-4 accent-[var(--ink)]" /> Wajib
              </label>
            </div>
          ))}
          <div>
            <Button type="submit" size="sm" loading={isSubmitting} disabled={!isDirty}>
              Simpan isian
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
