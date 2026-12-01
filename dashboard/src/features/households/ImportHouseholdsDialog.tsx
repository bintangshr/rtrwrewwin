import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, X } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError, downloadFile } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";

type RowIssue = { row: number; message: string };
type Preview = {
  total: number;
  toCreate: number;
  imported: number;
  skipped: (RowIssue & { nikMasked: string; headName: string })[];
  errors: RowIssue[];
  sample: { row: number; rt: string; nikMasked: string; headName: string; houseNo: string | null }[];
};

const MAX_FILE = 5 * 1024 * 1024;

/** Import data KK dari Excel/CSV: pilih file → pratinjau → simpan (semua baris harus valid). */
export function ImportHouseholdsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe();
  const toast = useToast();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | "template" | null>(null);

  useEffect(() => {
    if (open) {
      setFile(null);
      setPreview(null);
      setError(null);
    }
  }, [open]);

  const send = (f: File, commit: boolean) => {
    const form = new FormData();
    form.append("file", f);
    if (commit) form.append("commit", "true");
    return api<Preview>("/households/import", { method: "POST", form });
  };

  const choose = async (f: File) => {
    if (f.size > MAX_FILE) return setError("Ukuran file maksimal 5 MB.");
    setFile(f);
    setPreview(null);
    setError(null);
    setBusy("preview");
    try {
      setPreview(await send(f, false));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal membaca file.");
    } finally {
      setBusy(null);
    }
  };

  const commit = async () => {
    if (!file) return;
    setBusy("commit");
    try {
      const result = await send(file, true);
      await qc.invalidateQueries({ queryKey: ["households"] });
      toast.success(`${result.imported} data KK ditambahkan${result.skipped.length ? `, ${result.skipped.length} NIK sudah ada dilewati` : ""}.`);
      onClose();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal menyimpan data.");
    } finally {
      setBusy(null);
    }
  };

  const template = async () => {
    setBusy("template");
    try {
      await downloadFile("/households/import/template", "template-data-warga.xlsx");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal mengunduh template.");
    } finally {
      setBusy(null);
    }
  };

  const canCommit = preview && preview.errors.length === 0 && preview.toCreate > 0;

  return (
    <Modal open={open} onClose={onClose} title="Import data warga" size="lg">
      <div className="flex flex-col gap-4 text-sm">
        <p className="m-0 text-[13px] text-muted">
          Satu baris per Kartu Keluarga: NIK & nama kepala keluarga wajib; No. KK, No. rumah, dan jalan opsional.
          {me.role === "RW_ADMIN" ? " Kolom RT wajib diisi (mis. 01)." : " Semua baris masuk ke RT Anda."} Saat warga mendaftar di aplikasi dengan NIK yang
          sama, akunnya otomatis terhubung ke data ini. NIK yang sudah terdaftar dilewati.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" loading={busy === "template"} onClick={template}>
            <Download className="size-4" /> Unduh template
          </Button>
          {file ? (
            <span className="flex min-w-0 items-center gap-2 border border-line px-2 py-1.5 text-[13px]">
              <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{file.name}</span>
              <button type="button" aria-label="Ganti file" onClick={() => (setFile(null), setPreview(null), setError(null))}>
                <X className="size-4" />
              </button>
            </span>
          ) : (
            <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 border border-outline-variant px-3 text-[13px] font-semibold hover:bg-surface-container-low">
              <FileSpreadsheet className="size-4" aria-hidden /> Pilih file Excel / CSV
              <input
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void choose(f);
                }}
              />
            </label>
          )}
        </div>

        {busy === "preview" && <p className="m-0 text-[13px] text-muted">Memeriksa file…</p>}
        {error && (
          <div role="alert" className="border border-secondary bg-secondary-fixed px-3 py-2 text-[13px] text-on-secondary-fixed">
            {error}
          </div>
        )}

        {preview && (
          <div className="flex flex-col gap-3">
            <div className="civic-card grid grid-cols-3 gap-0 p-0">
              {[
                ["Baris terbaca", preview.total],
                ["Akan ditambahkan", preview.toCreate],
                ["Bermasalah", preview.errors.length],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col gap-0.5 border-r border-line px-3 py-2 last:border-r-0">
                  <span className="text-xs text-muted">{label}</span>
                  <span className={`text-xl font-bold ${label === "Bermasalah" && preview.errors.length ? "text-secondary" : ""}`}>{value}</span>
                </div>
              ))}
            </div>
            {preview.errors.length > 0 && (
              <IssueList title="Perbaiki baris berikut lalu pilih file lagi (belum ada data yang disimpan)" items={preview.errors} accent />
            )}
            {preview.skipped.length > 0 && (
              <IssueList
                title="NIK sudah terdaftar (dilewati)"
                items={preview.skipped.map((s) => ({ row: s.row, message: `${s.headName} (${s.nikMasked})` }))}
              />
            )}
            {preview.errors.length === 0 && preview.sample.length > 0 && (
              <IssueList
                title={`Contoh data baru${preview.toCreate > preview.sample.length ? ` (${preview.sample.length} dari ${preview.toCreate})` : ""}`}
                items={preview.sample.map((s) => ({
                  row: s.row,
                  message: `${s.rt} · ${s.headName} · ${s.nikMasked}${s.houseNo ? ` · No. ${s.houseNo}` : ""}`,
                }))}
              />
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={commit} disabled={!canCommit} loading={busy === "commit"}>
            {preview?.toCreate ? `Simpan ${preview.toCreate} data` : "Simpan"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function IssueList({ title, items, accent }: { title: string; items: RowIssue[]; accent?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={`text-[12.5px] font-semibold ${accent ? "text-secondary" : ""}`}>{title}</span>
      <ul className="m-0 max-h-48 list-none overflow-auto border border-line p-0 text-[13px]">
        {items.map((it) => (
          <li key={`${it.row}-${it.message}`} className="flex gap-3 border-b border-line px-3 py-1.5 last:border-b-0">
            <span className="w-16 shrink-0 font-mono text-xs text-muted">baris {it.row}</span>
            <span>{it.message}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
