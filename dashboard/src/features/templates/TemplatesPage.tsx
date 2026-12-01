import { useState } from "react";
import { useNavigate } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, FilePlus, FileText, Upload } from "lucide-react";
import { api, ApiError, downloadFile } from "@/lib/api";
import { cn } from "@/lib/cn";
import { FLOW_LABEL, formatDate } from "@/lib/format";
import type { LetterTemplate, Paginated } from "@/lib/types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Switch } from "@/components/ui/Field";
import { ActionMenu } from "@/components/ui/Menu";
import { EmptyState, ErrorState, PageBody, PageHeader } from "@/components/ui/Page";
import { RowsSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { UploadTemplateDialog } from "./UploadTemplateDialog";

export function TemplatesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState<LetterTemplate | null>(null);
  const list = useQuery({ queryKey: ["templates"], queryFn: () => api<Paginated<LetterTemplate>>("/letter-templates", { query: { pageSize: 100 } }) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["templates"] });
  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : "Aksi gagal.");

  const toggle = useMutation({
    mutationFn: (t: LetterTemplate) => api<LetterTemplate>(`/letter-templates/${t.id}`, { method: "PATCH", body: { active: !t.active } }),
    onSuccess: (t) => {
      toast.success(t.active ? `“${t.name}” tampil di aplikasi warga.` : `“${t.name}” disembunyikan dari aplikasi warga.`);
      refresh();
    },
    onError: fail,
  });
  const duplicate = useMutation({
    mutationFn: (t: LetterTemplate) => api<LetterTemplate>(`/letter-templates/${t.id}/duplicate`, { method: "POST" }),
    onSuccess: (t) => {
      toast.success(`Salinan dibuat (nonaktif): ${t.name}`);
      refresh();
    },
    onError: fail,
  });

  const rows = list.data?.data ?? [];
  const activeCount = rows.filter((t) => t.active).length;

  return (
    <>
      <PageHeader crumbs={[{ label: "Beranda", to: "/" }, { label: "Template Surat" }]} title="Template Surat" />
      <PageBody className="gap-5">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="flex flex-col gap-1.5 border border-dashed border-outline-variant p-[18px] text-left hover:bg-surface-container-low"
          >
            <Upload className="size-[22px]" aria-hidden />
            <span className="font-sans text-[21px]">Unggah file .docx</span>
            <span className="text-[13px] text-muted">Template dari Word. Tulis variabel seperti [nama] atau [nik].</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/template/baru")}
            className="flex flex-col gap-1.5 border border-outline-variant p-[18px] text-left hover:bg-surface-container-low"
          >
            <FilePlus className="size-[22px]" aria-hidden />
            <span className="font-sans text-[21px]">Buat dari nol</span>
            <span className="text-[13px] text-muted">Mulai dengan kop surat RW yang sudah terisi.</span>
          </button>
          <div className="civic-card gap-1.5 p-[18px]">
            <span className="eyebrow">Template aktif</span>
            <span className="font-sans text-[40px] leading-none">{list.data ? activeCount : list.isPending ? <Skeleton className="h-10 w-12" /> : "–"}</span>
            <span className="text-[13px] text-muted">Hanya template aktif yang muncul di aplikasi warga saat pengajuan</span>
          </div>
        </div>

        {list.isPending && <RowsSkeleton columns="minmax(0,1.5fr) minmax(0,0.7fr) 72px 104px 170px 40px" minWidth={760} rows={5} label="Memuat template…" />}
        {list.isError && <ErrorState error={list.error} onRetry={refresh} />}
        {list.data && rows.length === 0 && <EmptyState title="Belum ada template surat">Unggah file Word atau buat dari nol.</EmptyState>}
        {rows.length > 0 && (
          <div className="flex flex-col overflow-x-auto">
            <div className="eyebrow grid min-w-[760px] grid-cols-[minmax(0,1.5fr)_minmax(0,0.7fr)_72px_104px_170px_40px] gap-3 border-b border-outline-variant py-2">
              <span>Template</span>
              <span>Alur TTD</span>
              <span>Dipakai</span>
              <span>Diubah</span>
              <span>Tampil di aplikasi</span>
              <span className="sr-only">Aksi</span>
            </div>
            {rows.map((t) => (
              <div
                key={t.id}
                className={cn(
                  "grid min-w-[760px] grid-cols-[minmax(0,1.5fr)_minmax(0,0.7fr)_72px_104px_170px_40px] items-center gap-3 border-b border-outline-variant/30 py-3 text-sm",
                  !t.active && "text-ink/55",
                )}
              >
                <button type="button" onClick={() => navigate(`/template/${t.id}`)} className="flex min-w-0 items-start gap-2.5 text-left hover:underline">
                  <FileText className="mt-0.5 size-[18px] flex-none" aria-hidden />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-bold">{t.name}</span>
                    <span className="truncate text-[12.5px] text-muted no-underline">
                      {t.source === "DOCX" ? t.fileName : "Dibuat di editor"} · {t.variableCount} variabel
                      {t.warnings.length > 0 && (
                        <span className="ml-1.5 inline-flex items-center gap-1 text-secondary" title={t.warnings.join("\n")}>
                          <AlertTriangle className="size-3.5" /> periksa
                        </span>
                      )}
                    </span>
                  </span>
                </button>
                <span>{FLOW_LABEL[t.flow]}</span>
                <span className="font-mono text-[13px]">{t.usageCount}×</span>
                <span className="text-muted">{formatDate(t.updatedAt)}</span>
                <span className="flex items-center gap-2">
                  <Switch checked={t.active} label={`Tampilkan ${t.name} di aplikasi`} disabled={toggle.isPending} onChange={() => toggle.mutate(t)} />
                  <span className="text-[12.5px]">{t.active ? "Tampil" : "Disembunyikan"}</span>
                </span>
                <ActionMenu
                  label={`Aksi untuk ${t.name}`}
                  items={[
                    { label: "Edit", onSelect: () => navigate(`/template/${t.id}`) },
                    { label: "Unduh .docx", onSelect: () => downloadFile(`/letter-templates/${t.id}/download`, `${t.name}.docx`).catch(fail) },
                    {
                      label: "Pratinjau data contoh",
                      onSelect: () => downloadFile(`/letter-templates/${t.id}/preview`, `Pratinjau - ${t.name}.docx`).catch(fail),
                    },
                    { label: "Duplikat", onSelect: () => duplicate.mutate(t) },
                    { label: "Hapus", onSelect: () => setToDelete(t), danger: true },
                  ]}
                />
              </div>
            ))}
            {list.data && list.data.meta.total > rows.length && (
              <p className="m-0 pt-3 text-[12.5px] text-muted">
                Menampilkan {rows.length} dari {list.data.meta.total} template. Hapus atau duplikat yang tidak dipakai agar daftar tetap ringkas.
              </p>
            )}
          </div>
        )}
      </PageBody>

      <UploadTemplateDialog open={uploadOpen} onClose={() => setUploadOpen(false)} onCreated={(t) => navigate(`/template/${t.id}`)} />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Hapus template?"
        confirmLabel="Hapus template"
        danger
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await api(`/letter-templates/${toDelete.id}`, { method: "DELETE" });
            toast.success("Template dihapus.");
            await refresh();
          } catch (e) {
            fail(e);
          }
        }}
      >
        Template <strong>{toDelete?.name}</strong> tidak bisa dipilih warga lagi. Surat yang pernah dibuat dari template ini tetap tersimpan.
      </ConfirmDialog>
    </>
  );
}
