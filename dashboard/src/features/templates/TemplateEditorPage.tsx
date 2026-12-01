import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError, downloadFile } from "@/lib/api";
import type { LetterFlow, LetterTemplate } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Field, Input, Switch, Textarea } from "@/components/ui/Field";
import { PageBody, PageHeader } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import { FieldsEditor } from "./FieldsEditor";
import { FlowPicker } from "./FlowPicker";
import { TemplateEditor, type TemplateEditorHandle } from "./TemplateEditor";
import { VariablePanel } from "./VariablePanel";
import type { RwProfile } from "@/features/settings/ProfileSettingsPage";

const STARTER_HTML = `
<p style="text-align: center"><strong><u>JUDUL SURAT</u></strong></p>
<p style="text-align: center">Nomor: [nomor_surat]</p>
<p></p>
<p style="text-align: justify">Yang bertanda tangan di bawah ini, Ketua RT [rt] dan Ketua RW [rw] Kelurahan [kelurahan], Kecamatan [kecamatan], dengan ini menerangkan bahwa:</p>
<table><tbody>
<tr><td><p>Nama</p></td><td><p>: [nama]</p></td></tr>
<tr><td><p>NIK</p></td><td><p>: [nik]</p></td></tr>
<tr><td><p>Pekerjaan</p></td><td><p>: [pekerjaan]</p></td></tr>
<tr><td><p>Alamat</p></td><td><p>: [alamat]</p></td></tr>
</tbody></table>
<p style="text-align: justify">Adalah benar warga kami. Surat ini dibuat untuk keperluan [keperluan].</p>
<p style="text-align: justify">Demikian surat ini kami buat agar dapat dipergunakan sebagaimana mestinya.</p>
<p style="text-align: right">[kota], [tanggal_surat]</p>
<table><tbody>
<tr><td><p style="text-align: center">Ketua RT [rt]</p><p style="text-align: center">[ttd_rt]</p><p style="text-align: center">[nama_ketua_rt]</p></td>
<td><p style="text-align: center">Ketua RW [rw]</p><p style="text-align: center">[ttd_rw] [cap_rw]</p><p style="text-align: center">[nama_ketua_rw]</p></td></tr>
</tbody></table>`;

/** Buat template baru dari nol, atau ubah template yang dibuat di editor. */
export function TemplateEditorPage({ template, onSaved }: { template?: LetterTemplate; onSaved?: (t: LetterTemplate) => void }) {
  const me = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const editorRef = useRef<TemplateEditorHandle>(null);
  const [name, setName] = useState(template?.name ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [flow, setFlow] = useState<LetterFlow>(template?.flow ?? "RT_RW");
  const [active, setActive] = useState(template?.active ?? true);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const unsaved = useUnsavedChanges(dirty);

  // Kop sama dengan yang dicetak server (dari Setting → Profil RW).
  const profile = useQuery({ queryKey: ["settings", "profile"], queryFn: () => api<RwProfile>("/settings/profile") });
  const kop = profile.data?.kop ?? { title: `RUKUN WARGA ${me.rw?.name.replace(/\D/g, "") ?? ""}`, region: "", contact: "" };

  const save = async () => {
    if (name.trim().length < 3) return setNameError("Nama template minimal 3 karakter.");
    setNameError(null);
    setSaving(true);
    try {
      const htmlBody = editorRef.current?.getHtml() ?? "";
      const body = { name: name.trim(), description: description.trim() || (template ? null : undefined), flow, htmlBody };
      const saved = template
        ? await api<LetterTemplate>(`/letter-templates/${template.id}`, { method: "PATCH", body: { ...body, active } })
        : await api<LetterTemplate>("/letter-templates", { method: "POST", body });
      await qc.invalidateQueries({ queryKey: ["templates"] });
      setDirty(false);
      toast.success(`Template disimpan · ${saved.variableCount} variabel.`);
      if (template) onSaved?.(saved);
      else {
        unsaved.allowLeave();
        navigate(`/template/${saved.id}`, { replace: true });
      }
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menyimpan template.");
    } finally {
      setSaving(false);
    }
  };

  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Gagal mengunduh.");

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Beranda", to: "/" }, { label: "Template Surat", to: "/template" }, { label: template ? "Edit" : "Buat dari nol" }]}
        title={template?.name ?? "Template baru"}
      />
      <PageBody>
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-8">
            <TemplateEditor ref={editorRef} initialHtml={template?.htmlBody ?? STARTER_HTML} kop={kop} onDirty={() => setDirty(true)} />
            {template && <FieldsEditor template={template} onSaved={(t) => onSaved?.(t)} />}
          </div>

          <aside className="civic-aside sticky top-[110px] flex flex-col gap-4 p-5">
            <Field label="Nama template" error={nameError ?? undefined} required>
              {(p) => <Input {...p} value={name} onChange={(e) => (setName(e.target.value), setDirty(true))} />}
            </Field>
            <Field label="Keterangan untuk warga">
              {(p) => <Textarea {...p} value={description} onChange={(e) => (setDescription(e.target.value), setDirty(true))} className="min-h-16" />}
            </Field>
            <FlowPicker value={flow} onChange={(v) => (setFlow(v), setDirty(true))} />
            {template && (
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>Tampil di aplikasi warga</span>
                <Switch checked={active} label="Tampil di aplikasi warga" onChange={(v) => (setActive(v), setDirty(true))} />
              </label>
            )}
            <VariablePanel onInsert={(k) => editorRef.current?.insertVariable(k)} />
            <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
              <Button onClick={save} loading={saving} className="justify-start">
                {dirty || !template ? "Simpan template" : "Tersimpan"}
              </Button>
              {template && (
                <>
                  <Button variant="outline" className="justify-start" disabled={dirty} onClick={() => downloadFile(`/letter-templates/${template.id}/preview`, "pratinjau.docx").catch(fail)}>
                    Pratinjau dengan data contoh
                  </Button>
                  <Button variant="outline" className="justify-start" disabled={dirty} onClick={() => downloadFile(`/letter-templates/${template.id}/download`, `${template.name}.docx`).catch(fail)}>
                    Unduh sebagai .docx
                  </Button>
                </>
              )}
              {template && dirty && <span className="text-[12px] text-muted">Simpan dulu untuk pratinjau/unduh versi terbaru.</span>}
              <Button variant="ghost" className="justify-start" onClick={() => navigate("/template")}>
                ← Kembali ke daftar
              </Button>
            </div>
          </aside>
        </div>
      </PageBody>
      {unsaved.dialog}
    </>
  );
}
