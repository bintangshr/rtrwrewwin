import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { api, ApiError, downloadFile } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { LetterFlow, LetterTemplate } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field, Input, Switch, Textarea } from "@/components/ui/Field";
import { ErrorState, PageBody, PageHeader, SectionHeader } from "@/components/ui/Page";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import { FieldsEditor } from "./FieldsEditor";
import { FlowPicker } from "./FlowPicker";
import { TemplateEditorPage } from "./TemplateEditorPage";

export function TemplateDetailPage() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const key = ["templates", id];
  const tpl = useQuery({ queryKey: key, queryFn: () => api<LetterTemplate>(`/letter-templates/${id}`) });
  const onSaved = (t: LetterTemplate) => {
    qc.setQueryData(key, t);
    qc.invalidateQueries({ queryKey: ["templates"], exact: true });
  };

  if (tpl.isPending) return <PageSkeleton />;
  if (tpl.isError)
    return (
      <PageBody>
        <ErrorState error={tpl.error} onRetry={() => tpl.refetch()} />
      </PageBody>
    );
  return tpl.data.source === "EDITOR" ? (
    <TemplateEditorPage key={tpl.data.id} template={tpl.data} onSaved={onSaved} />
  ) : (
    <DocxTemplatePage key={tpl.data.id} template={tpl.data} onSaved={onSaved} />
  );
}

function DocxTemplatePage({ template: t, onSaved }: { template: LetterTemplate; onSaved: (t: LetterTemplate) => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(t.name);
  const [description, setDescription] = useState(t.description ?? "");
  const [flow, setFlow] = useState<LetterFlow>(t.flow);
  const [active, setActive] = useState(t.active);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dirty = name !== t.name || description !== (t.description ?? "") || flow !== t.flow || active !== t.active;
  const unsaved = useUnsavedChanges(dirty);
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Aksi gagal.");

  const save = useMutation({
    mutationFn: () =>
      api<LetterTemplate>(`/letter-templates/${t.id}`, { method: "PATCH", body: { name: name.trim(), description: description.trim() || null, flow, active } }),
    onSuccess: (saved) => {
      onSaved(saved);
      toast.success("Pengaturan template disimpan.");
    },
    onError: fail,
  });
  const replace = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return api<LetterTemplate>(`/letter-templates/${t.id}/file`, { method: "PUT", form });
    },
    onSuccess: (saved) => {
      onSaved(saved);
      toast.success(`File diganti · ${saved.variableCount} variabel terdeteksi.`);
    },
    onError: fail,
  });
  const duplicate = useMutation({
    mutationFn: () => api<LetterTemplate>(`/letter-templates/${t.id}/duplicate`, { method: "POST" }),
    onSuccess: (copy) => {
      qc.invalidateQueries({ queryKey: ["templates"] });
      toast.success("Salinan dibuat (nonaktif).");
      navigate(`/template/${copy.id}`);
    },
    onError: fail,
  });

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Template Surat", to: "/template" }, { label: t.name }]} title={t.name} />
      <PageBody>
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-8">
            <section className="flex flex-col gap-3">
              <SectionHeader title="File template" />
              <div className="civic-card flex flex-wrap items-center justify-between gap-4 p-4 md:p-5">
                <span className="flex items-center gap-3">
                  <FileText className="size-6" aria-hidden />
                  <span className="flex flex-col">
                    <span className="font-semibold">{t.fileName}</span>
                    <span className="text-[12.5px] text-muted">
                      {t.variableCount} variabel · diubah {formatDateTime(t.updatedAt)} · dipakai {t.usageCount}×
                    </span>
                  </span>
                </span>
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept=".docx"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) replace.mutate(f);
                      e.target.value = "";
                    }}
                  />
                  <span className="inline-flex min-h-8 items-center border border-outline-variant px-3 text-[13px] font-bold hover:bg-surface-container-low">
                    {replace.isPending ? "Mengunggah…" : "Ganti file .docx"}
                  </span>
                </label>
              </div>
              <div className="flex flex-wrap gap-1">
                {t.variables.map((v) => (
                  <span key={v} className="tpl-var">
                    [{v}]
                  </span>
                ))}
              </div>
            </section>
            <FieldsEditor template={t} onSaved={onSaved} />
          </div>

          <aside className="civic-aside sticky top-[110px] flex flex-col gap-4 p-5">
            <Field label="Nama template" required>
              {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label="Keterangan untuk warga">
              {(p) => <Textarea {...p} value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-16" />}
            </Field>
            <FlowPicker value={flow} onChange={setFlow} />
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Tampil di aplikasi warga</span>
              <Switch checked={active} label="Tampil di aplikasi warga" onChange={setActive} />
            </label>
            <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
              <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!dirty || name.trim().length < 3} className="justify-start">
                {dirty ? "Simpan pengaturan" : "Tersimpan"}
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() => downloadFile(`/letter-templates/${t.id}/preview`, "pratinjau.docx").catch(fail)}
              >
                Pratinjau dengan data contoh
              </Button>
              <Button
                variant="outline"
                className="justify-start"
                onClick={() => downloadFile(`/letter-templates/${t.id}/download`, `${t.name}.docx`).catch(fail)}
              >
                Unduh .docx
              </Button>
              <Button variant="outline" className="justify-start" loading={duplicate.isPending} onClick={() => duplicate.mutate()}>
                Duplikat
              </Button>
              <Button variant="danger" className="justify-start" onClick={() => setConfirmDelete(true)}>
                Hapus template
              </Button>
              <Button variant="ghost" className="justify-start" onClick={() => navigate("/template")}>
                ← Kembali ke daftar
              </Button>
            </div>
          </aside>
        </div>
      </PageBody>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Hapus template?"
        confirmLabel="Hapus template"
        danger
        onConfirm={async () => {
          try {
            await api(`/letter-templates/${t.id}`, { method: "DELETE" });
            await qc.invalidateQueries({ queryKey: ["templates"] });
            toast.success("Template dihapus.");
            unsaved.allowLeave();
            navigate("/template", { replace: true });
          } catch (e) {
            fail(e);
          }
        }}
      >
        Template <strong>{t.name}</strong> tidak bisa dipilih warga lagi. Surat yang pernah dibuat dari template ini tetap tersimpan.
      </ConfirmDialog>
      {unsaved.dialog}
    </>
  );
}
