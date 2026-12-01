import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { LetterTemplate } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { FlowPicker } from "./FlowPicker";

const MAX_BYTES = 5 * 1024 * 1024;
const schema = z.object({
  name: z.string().trim().min(3, "Nama template minimal 3 karakter.").max(120),
  description: z.string().trim().max(500),
  flow: z.enum(["RT_RW", "RW_ONLY", "RT_ONLY"]),
});
type Values = z.infer<typeof schema>;

export function UploadTemplateDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (t: LetterTemplate) => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", description: "", flow: "RT_RW" } });

  const pick = (f: File | undefined) => {
    setFileError(null);
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) return setFileError("Pilih file Word berakhiran .docx.");
    if (f.size > MAX_BYTES) return setFileError("Ukuran file maksimal 5 MB.");
    setFile(f);
    if (!form.getValues("name")) form.setValue("name", f.name.replace(/\.docx$/i, ""), { shouldValidate: true });
  };

  const close = () => {
    form.reset();
    setFile(null);
    setFileError(null);
    onClose();
  };

  const submit = form.handleSubmit(async (v) => {
    if (!file) return setFileError("Pilih file .docx terlebih dahulu.");
    const data = new FormData();
    data.append("file", file);
    data.append("name", v.name);
    data.append("flow", v.flow);
    if (v.description) data.append("description", v.description);
    try {
      const t = await api<LetterTemplate>("/letter-templates/upload", { method: "POST", form: data });
      await qc.invalidateQueries({ queryKey: ["templates"] });
      toast.success(`Template diunggah · ${t.variableCount} variabel terdeteksi.`);
      close();
      onCreated(t);
    } catch (e) {
      // Kesalahan isi dokumen (penanda rusak, macro, dll.) ditampilkan di bawah pilihan file.
      setFileError(e instanceof ApiError ? e.message : "Gagal mengunggah template.");
    }
  });

  return (
    <Modal open={open} onClose={close} title="Unggah template .docx">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <label className="civic-card flex cursor-pointer flex-col items-center gap-1.5 border-dashed p-6 text-center hover:bg-surface-container-low">
          <input
            type="file"
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <FileUp className="size-6" aria-hidden />
          <span className="text-sm font-semibold">{file ? file.name : "Klik untuk pilih file .docx"}</span>
          <span className="text-[12.5px] text-muted">Tulis variabel dalam kurung siku, mis. [nama], [nik], [keperluan]. Maks. 5 MB, tanpa macro.</span>
        </label>
        {fileError && (
          <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-sm text-on-secondary-fixed">
            {fileError}
          </div>
        )}
        <Field label="Nama template" error={form.formState.errors.name?.message} required>
          {(p) => <Input {...p} {...form.register("name")} />}
        </Field>
        <Field label="Keterangan" hint="Ditampilkan ke warga saat memilih jenis surat (opsional).">
          {(p) => <Textarea {...p} {...form.register("description")} className="min-h-16" />}
        </Field>
        <FlowPicker value={form.watch("flow")} onChange={(v) => form.setValue("flow", v)} />
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="outline" onClick={close}>
            Batal
          </Button>
          <Button type="submit" loading={form.formState.isSubmitting}>
            Unggah template
          </Button>
        </div>
      </form>
    </Modal>
  );
}
