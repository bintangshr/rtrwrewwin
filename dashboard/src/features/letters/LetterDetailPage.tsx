import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Circle, Download, FileText, Paperclip } from "lucide-react";
import { useMe } from "@/auth/AuthProvider";
import { api, ApiError, downloadFile } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDateOnly, formatDateTime, FLOW_LABEL } from "@/lib/format";
import type { LetterDetail } from "@/lib/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, PageBody, PageHeader, SectionHeader } from "@/components/ui/Page";
import { DetailSkeleton, ImageSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { ExternalSignDialog } from "./ExternalSignDialog";
import { DocSignDialog } from "./DocSignDialog";
import { EVENT_LABEL, STATUS_LABEL, STATUS_TONE } from "./labels";

export function LetterDetailPage() {
  const { id = "" } = useParams();
  const key = ["letters", id];
  const letter = useQuery({ queryKey: key, queryFn: () => api<LetterDetail>(`/letters/${id}`) });
  const l = letter.data;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Beranda", to: "/" }, { label: "TTD Surat", to: "/surat" }, { label: l?.code ?? "Tinjau" }]}
        title={l ? l.template.name : "Tinjau surat"}
      />
      <PageBody>
        {letter.isPending && <DetailSkeleton label="Memuat surat…" />}
        {letter.isError && <ErrorState error={letter.error} onRetry={() => letter.refetch()} />}
        {l && (
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-6">
              <Preview letter={l} />
              <FieldsAndAttachments letter={l} />
              <Timeline letter={l} />
            </div>
            <Aside letter={l} />
          </div>
        )}
      </PageBody>
    </>
  );
}

/** Pratinjau A4: PDF bila server punya LibreOffice; bila belum, tawarkan unduh .docx. */
function Preview({ letter: l }: { letter: LetterDetail }) {
  const toast = useToast();
  const [state, setState] = useState<{ url: string; type: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    let url: string | null = null;
    let active = true;
    setState(null);
    setFailed(null);
    api<Response>(`/letters/${l.id}/preview`, { raw: true })
      .then(async (res) => {
        const blob = await res.blob();
        const next = URL.createObjectURL(blob);
        if (!active) {
          URL.revokeObjectURL(next);
          return;
        }
        url = next;
        setState({ url: next, type: blob.type });
      })
      .catch((e) => active && setFailed(e instanceof ApiError ? e.message : "Gagal memuat pratinjau."));
    return () => {
      active = false;
      const toRevoke = url;
      url = null;
      setState(null);
      // Tunda revoke agar <iframe>/<img> sempat melepas blob: URL (hindari ERR_FILE_NOT_FOUND).
      if (toRevoke) {
        requestAnimationFrame(() => {
          setTimeout(() => URL.revokeObjectURL(toRevoke), 0);
        });
      }
    };
    // Muat ulang pratinjau setelah status/TTD berubah.
  }, [l.id, l.version]);

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader
        title="Pratinjau surat"
        action={
          state && (
            <button
              type="button"
              className="flex items-center gap-1 text-[13px] font-bold text-ink underline-offset-2 hover:underline"
              onClick={() => downloadFile(`/letters/${l.id}/preview`, `${l.code}.pdf`).catch(() => toast.error("Gagal mengunduh."))}
            >
              <Download className="size-4" /> Unduh
            </button>
          )
        }
      />
      {!state && !failed && <ImageSkeleton className="h-[640px] w-full" label="Menyiapkan pratinjau surat…" />}
      {failed && <ErrorState error={new ApiError(0, "PREVIEW", failed)} />}
      {state?.type === "application/pdf" && (
        <div className="paper-frame mx-auto w-full max-w-[820px] p-3 sm:p-5">
          <iframe title={`Pratinjau ${l.code}`} src={state.url} className="h-[min(960px,70vh)] w-full bg-paper" />
        </div>
      )}
      {state && state.type !== "application/pdf" && (
        <div className="flex flex-col items-start gap-3 border border-dashed border-line bg-surface p-5 text-sm">
          <span className="flex items-center gap-2 font-semibold">
            <FileText className="size-5" /> Surat sudah terisi data pemohon (format Word).
          </span>
          <span className="text-muted">
            Pratinjau langsung di halaman ini (PDF) aktif setelah LibreOffice dipasang di server. Untuk sementara, unduh lalu buka di Word.
          </span>
          <a href={state.url} download={`${l.code}.docx`} className="inline-flex min-h-8 items-center gap-2 bg-primary px-3 text-[13px] font-bold text-on-primary">
            <Download className="size-4" /> Unduh pratinjau .docx
          </a>
        </div>
      )}
    </section>
  );
}

function FieldsAndAttachments({ letter: l }: { letter: LetterDetail }) {
  const toast = useToast();
  const open = async (key: string, name: string) => {
    try {
      await downloadFile(`/letters/${l.id}/attachments/${key}`, name);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal membuka lampiran.");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="flex flex-col">
        <SectionHeader title="Isian pemohon" />
        {l.fields.length === 0 && <span className="py-3 text-sm text-muted">Tidak ada isian tambahan.</span>}
        {l.fields.map((f) => (
          <div key={f.key} className="flex flex-col gap-0.5 border-b border-outline-variant/30 py-2.5">
            <span className="text-xs text-ink/60">{f.label}</span>
            <span className="whitespace-pre-wrap text-sm font-semibold">{f.type === "date" && f.value ? formatDateOnly(f.value) : f.value || "–"}</span>
          </div>
        ))}
      </section>
      <section className="flex flex-col">
        <SectionHeader title="Lampiran" />
        {l.attachments.length === 0 && <span className="py-3 text-sm text-muted">Tidak ada lampiran.</span>}
        {l.attachments.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={() => open(a.key, a.name)}
            className="flex items-center gap-2 border-b border-outline-variant/30 py-2.5 text-left text-sm hover:bg-surface-container-low"
          >
            <Paperclip className="size-4 flex-none" aria-hidden />
            <span className="flex-1 font-semibold">{a.name}</span>
            <span className="text-[12px] text-muted">{a.type === "application/pdf" ? "PDF" : "Gambar"}</span>
          </button>
        ))}
      </section>
    </div>
  );
}

function Timeline({ letter: l }: { letter: LetterDetail }) {
  return (
    <section className="flex flex-col">
      <SectionHeader title="Riwayat" />
      {l.events.map((e, i) => (
        <div key={i} className="grid grid-cols-[150px_minmax(0,1fr)] gap-3 border-b border-outline-variant/30 py-2.5 text-sm">
          <span className="text-[12.5px] text-muted">{formatDateTime(e.at)}</span>
          <span className="flex flex-col gap-0.5">
            <span>
              <strong>{EVENT_LABEL[e.action]}</strong> · {e.actor}
            </span>
            {e.note && <span className="border-l-2 border-outline-variant/30 pl-2 text-[13px] text-ink/80">“{e.note}”</span>}
          </span>
        </div>
      ))}
    </section>
  );
}

function SignatureBox({ title, signed, waiting, skipped }: { title: string; signed: LetterDetail["rtSigned"]; waiting: boolean; skipped?: boolean }) {
  return (
    <div className={cn("flex flex-col gap-1 border p-3", signed ? "border-outline-variant" : "border-dashed border-line")}>
      <span className="flex items-center justify-between text-xs text-ink/60">
        {title}
        {signed ? <CheckCircle2 className="size-4 text-ink" /> : <Circle className="size-4" />}
      </span>
      {skipped ? (
        <span className="text-[13px] text-muted">Tidak diperlukan pada alur ini</span>
      ) : signed ? (
        <>
          <span className="text-sm font-bold">{signed.by}</span>
          <span className="text-[12px] text-muted">{formatDateTime(signed.at)}</span>
        </>
      ) : (
        <span className={cn("text-[13px]", waiting ? "font-semibold text-secondary" : "text-muted")}>{waiting ? "Menunggu tanda tangan" : "Belum"}</span>
      )}
    </div>
  );
}

function Aside({ letter: l }: { letter: LetterDetail }) {
  const me = useMe();
  const toast = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"revise" | "reject" | null>(null);
  const [externalSign, setExternalSign] = useState(false);
  const [docSign, setDocSign] = useState(false);
  const [busy, setBusy] = useState(false);
  const isRw = me.role === "RW_ADMIN";
  const isSekretarisRw = isRw && me.position === "SEKRETARIS";
  const isExternal = l.template.source === "EXTERNAL_PDF" || Boolean(l.hasSourcePdf);

  const refresh = (updated: LetterDetail) => {
    qc.setQueryData(["letters", l.id], updated);
    qc.invalidateQueries({ queryKey: ["letters"], exact: false, refetchType: "active" });
  };
  const fail = (e: unknown) => {
    toast.error(e instanceof ApiError ? e.message : "Aksi gagal.");
    if (e instanceof ApiError && e.code === "CONFLICT") qc.invalidateQueries({ queryKey: ["letters", l.id] });
  };

  const check = async () => {
    setBusy(true);
    try {
      refresh(await api<LetterDetail>(`/letters/${l.id}/check`, { method: "POST", body: { version: l.version } }));
      toast.success("Surat ditandai sudah diperiksa. Siap ditandatangani Ketua RW.");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const reviseTarget = isRw ? (l.template.flow === "RW_ONLY" ? "warga" : "Ketua RT") : "warga";

  return (
    <aside className="civic-aside sticky top-[118px] p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-muted">{l.code}</span>
        <Badge tone={STATUS_TONE[l.status]}>{STATUS_LABEL[l.status]}</Badge>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-ink/60">Pemohon</span>
        <Link to={`/warga/${l.applicant.householdId}`} className="text-base font-bold hover:underline">
          {l.applicant.name}
        </Link>
        <span className="text-[12.5px] text-muted">
          {l.rt.code} · <span className="font-mono">{l.applicant.nikMasked}</span>
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-[12.5px]">
        <div className="flex flex-col">
          <span className="text-ink/60">Alur TTD</span>
          <span className="font-semibold">{FLOW_LABEL[l.template.flow]}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-ink/60">Nomor surat</span>
          <span className="font-mono font-semibold">{l.number ?? "–"}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <SignatureBox title="TTD RT" signed={l.rtSigned} waiting={l.status === "WAIT_RT"} skipped={l.template.flow === "RW_ONLY"} />
        <SignatureBox title="TTD + cap RW" signed={l.rwSigned} waiting={l.status === "WAIT_RW"} skipped={l.template.flow === "RT_ONLY"} />
      </div>
      {l.rwSigned?.onBehalf && <span className="-mt-2 text-[12px] text-muted">Disahkan Sekretaris RW a.n. Ketua RW.</span>}
      {l.status === "WAIT_RW" && l.template.flow !== "RT_ONLY" && (
        <span className={`text-[12.5px] ${l.rwChecked ? "text-ink" : "text-muted"}`}>
          {l.rwChecked ? `✓ Kelengkapan diperiksa ${l.rwChecked.by ?? "RW"} · ${formatDateTime(l.rwChecked.at)}` : "Kelengkapan belum diperiksa Sekretaris RW."}
        </span>
      )}

      {l.canSign ? (
        <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
          {!l.hasSignature && (
            <div className="border border-secondary bg-secondary-fixed px-3 py-2 text-[13px] text-on-secondary-fixed">
              Anda belum menyimpan tanda tangan.{" "}
              <button type="button" onClick={() => navigate("/setting/tanda-tangan")} className="font-bold underline">
                Simpan di Setting → Tanda tangan
              </button>
            </div>
          )}
          {l.canCheck && (
            <Button variant={isSekretarisRw ? "primary" : "outline"} className="justify-start" loading={busy} onClick={check}>
              Tandai sudah diperiksa
            </Button>
          )}
          <Button
            variant={l.canCheck && isSekretarisRw ? "outline" : "primary"}
            className="justify-start"
            disabled={!l.hasSignature}
            onClick={() => (isExternal ? setExternalSign(true) : setDocSign(true))}
          >
            {isSekretarisRw ? "Sahkan a.n. Ketua RW" : "Letakkan TTD & setujui"}
          </Button>
          <Button variant="outline" className="justify-start" onClick={() => setDialog("revise")}>
            Revisi ke {reviseTarget}
          </Button>
          <Button variant="danger" className="justify-start" onClick={() => setDialog("reject")}>
            Tolak
          </Button>
        </div>
      ) : (
        <div className="border-t border-outline-variant pt-3 text-[13px] text-muted">
          {l.status === "SIGNED"
            ? `Surat final diterbitkan ${l.finalizedAt ? formatDateTime(l.finalizedAt) : ""}.`
            : l.status === "REJECTED"
              ? "Surat ini ditolak."
              : l.status === "REVISION_CITIZEN"
                ? "Menunggu warga memperbaiki permohonan."
                : `Mode baca saja: surat ${STATUS_LABEL[l.status].toLowerCase()}.`}
        </div>
      )}

      {l.status === "SIGNED" && <FinalDocument letter={l} canRegenerate={isRw} onUpdated={refresh} />}

      {l.template.deleted && <span className="text-[12px] text-muted">Template surat ini sudah dihapus; permohonan tetap diproses.</span>}

      <ExternalSignDialog
        letter={l}
        open={externalSign}
        onClose={() => setExternalSign(false)}
        onSigned={refresh}
      />
      <DocSignDialog letter={l} open={docSign} onClose={() => setDocSign(false)} onSigned={refresh} />

      <NoteDialog
        open={dialog === "revise"}
        title={`Revisi ke ${reviseTarget}`}
        description={`Surat dikembalikan ke ${reviseTarget} untuk diperbaiki. Tulis apa yang perlu diperbaiki.`}
        confirmLabel="Kembalikan untuk revisi"
        onClose={() => setDialog(null)}
        onSubmit={async (note) => {
          refresh(await api<LetterDetail>(`/letters/${l.id}/revise`, { method: "POST", body: { version: l.version, note } }));
          toast.success(`Surat dikembalikan ke ${reviseTarget}.`);
          setDialog(null);
        }}
      />
      <NoteDialog
        open={dialog === "reject"}
        title="Tolak permohonan"
        description="Permohonan ditutup dan alasan penolakan dikirim ke warga."
        confirmLabel="Tolak permohonan"
        danger
        onClose={() => setDialog(null)}
        onSubmit={async (note) => {
          refresh(await api<LetterDetail>(`/letters/${l.id}/reject`, { method: "POST", body: { version: l.version, note } }));
          toast.success("Permohonan ditolak.");
          setDialog(null);
        }}
      />
    </aside>
  );
}

function FinalDocument({ letter: l, canRegenerate, onUpdated }: { letter: LetterDetail; canRegenerate: boolean; onUpdated: (l: LetterDetail) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const ready = l.document.pdf || l.document.docx;
  return (
    <div className="flex flex-col gap-2 border-t border-outline-variant pt-3">
      {ready ? (
        <Button
          variant="outline"
          className="justify-start"
          onClick={() =>
            downloadFile(`/letters/${l.id}/document`, `${l.number ?? l.code}.${l.document.pdf ? "pdf" : "docx"}`).catch(() => toast.error("Gagal mengunduh."))
          }
        >
          <Download className="size-4" /> Unduh surat final ({l.document.pdf ? "PDF" : "Word"})
        </Button>
      ) : (
        <span className="text-[13px] text-secondary">Dokumen final belum terbentuk.</span>
      )}
      {canRegenerate && (!l.document.pdf || !ready) && (
        <Button
          variant="ghost"
          className="justify-start"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const updated = await api<LetterDetail>(`/letters/${l.id}/document/regenerate`, { method: "POST" });
              onUpdated(updated);
              toast.success(updated.document.pdf ? "Dokumen PDF dibuat." : "Dokumen dibuat ulang (PDF butuh LibreOffice di server).");
            } catch (e) {
              toast.error(e instanceof ApiError ? e.message : "Gagal membuat dokumen.");
            } finally {
              setBusy(false);
            }
          }}
        >
          Buat ulang dokumen
        </Button>
      )}
    </div>
  );
}

const noteSchema = z.object({ note: z.string().trim().min(5, "Catatan minimal 5 karakter.").max(1000) });

function NoteDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onSubmit: (note: string) => Promise<void>;
}) {
  const form = useForm<{ note: string }>({ resolver: zodResolver(noteSchema), defaultValues: { note: "" } });
  useEffect(() => {
    if (open) form.reset({ note: "" });
  }, [open, form]);
  const submit = form.handleSubmit(async (v) => {
    try {
      await onSubmit(v.note);
    } catch (e) {
      form.setError("note", { message: e instanceof ApiError ? e.message : "Aksi gagal." });
    }
  });
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <p className="m-0 text-[13px] text-muted">{description}</p>
        <Field label="Catatan" error={form.formState.errors.note?.message} required>
          {(p) => <Textarea {...p} {...form.register("note")} placeholder="Minimal 5 karakter" />}
        </Field>
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant={danger ? "accent" : "primary"} loading={form.formState.isSubmitting}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
