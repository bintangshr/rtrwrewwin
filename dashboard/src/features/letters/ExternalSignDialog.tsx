import { useCallback, useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { api, ApiError, fetchImageUrl } from "@/lib/api";
import type { LetterDetail } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Draggable, SizeSlider, trimToInk } from "./signParts";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

type Props = {
  letter: LetterDetail;
  open: boolean;
  onClose: () => void;
  onSigned: (updated: LetterDetail) => void;
};

type Disp = { w: number; h: number };
/** Pusat kotak, 0–1 dari kiri / atas tampilan. */
type Pos = { x: number; y: number };
type Layout = { signatureHeightCm: number; signatureWidthCm: number; stampSizeCm: number; hasStamp: boolean };

/** 1 cm dalam satuan PDF (point). */
const CM_PT = 28.35;
/** Skala render pdf.js; lebar halaman dalam point = lebar viewport / RENDER_SCALE. */
const RENDER_SCALE = 1.4;
const clamp = (v: number) => Math.min(0.97, Math.max(0.03, v));

/**
 * Modal: pratinjau halaman terakhir PDF, geser & atur besar TTD (dan cap RW saat TTD RW), lalu POST /sign.
 * Kotak memakai ukuran asli dari server (cm → skala halaman), jadi posisi di layar = posisi di dokumen jadi.
 */
export function ExternalSignDialog({ letter, open, onClose, onSigned }: Props) {
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pagePt = useRef<{ w: number; h: number } | null>(null);
  const [sigUrl, setSigUrl] = useState<string | null>(null);
  const [stampUrl, setStampUrl] = useState<string | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [disp, setDisp] = useState<Disp>({ w: 320, h: 440 });
  const [sigPos, setSigPos] = useState<Pos>({ x: 0.5, y: 0.72 });
  const [sigScale, setSigScale] = useState(1);
  const [stampPos, setStampPos] = useState<Pos>({ x: 0.62, y: 0.72 });
  const [stampScale, setStampScale] = useState(1);

  const fitDisp = useCallback(() => {
    const pt = pagePt.current;
    const wrap = wrapRef.current;
    if (!pt || !wrap) return;
    const vw = pt.w * RENDER_SCALE;
    const vh = pt.h * RENDER_SCALE;
    const s = Math.min(Math.max(wrap.clientWidth, 280) / vw, 480 / vh, 1.5);
    setDisp({ w: Math.max(1, vw * s), h: Math.max(1, vh * s) });
  }, []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const urls: string[] = [];
    setSigPos({ x: 0.5, y: 0.72 });
    setSigScale(1);
    setStampPos({ x: 0.62, y: 0.72 });
    setStampScale(1);
    setLoading(true);
    pagePt.current = null;

    (async () => {
      try {
        // Dialog <dialog> baru showModal di effect Modal — tunggu layout agar clientWidth > 0.
        await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
        if (!alive) return;

        const [blobRes, rawSig, lay] = await Promise.all([
          // Tahap RW: pratinjau sudah memuat TTD RT, agar TTD RW & cap tidak menimpanya.
          api<Response>(`/letters/${letter.id}/${letter.status === "WAIT_RW" ? "preview" : "source"}`, { raw: true }),
          fetchImageUrl("/me/signature/image"),
          api<Layout>(`/letters/${letter.id}/sign-layout`),
        ]);
        urls.push(rawSig);
        // Cap hanya dipakai saat TTD RW.
        const withStamp = lay.hasStamp && letter.status === "WAIT_RW";
        const stamp = withStamp ? await fetchImageUrl(`/letters/${letter.id}/stamp`) : null;
        if (stamp) urls.push(stamp);
        const sig = (await trimToInk(rawSig)).url;
        if (!alive) return;
        setSigUrl(sig);
        setStampUrl(stamp);
        setLayout(lay);

        const data = new Uint8Array(await blobRes.arrayBuffer());
        const doc = await pdfjs.getDocument({ data }).promise;
        const page = await doc.getPage(doc.numPages);
        const viewport = page.getViewport({ scale: RENDER_SCALE });
        pagePt.current = { w: viewport.width / RENDER_SCALE, h: viewport.height / RENDER_SCALE };

        // Tunggu canvas ter-mount di dalam dialog yang sudah terbuka.
        let canvas = canvasRef.current;
        for (let i = 0; i < 10 && !canvas; i++) {
          await new Promise((r) => setTimeout(r, 32));
          canvas = canvasRef.current;
        }
        if (!canvas || !alive) throw new Error("Kanvas PDF belum siap.");

        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Kanvas tidak mendukung 2D.");
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (!alive) return;
        fitDisp();
      } catch (e) {
        if (!alive) return;
        toast.error(e instanceof ApiError ? e.message : "Gagal memuat PDF.");
        onClose();
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
      setSigUrl(null);
      setStampUrl(null);
      requestAnimationFrame(() => setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 0));
    };
  }, [open, letter.id, letter.status, onClose, toast, fitDisp]);

  useEffect(() => {
    if (!open) return;
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => fitDisp());
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [open, loading, fitDisp]);

  // Ukuran kotak di layar = ukuran asli (cm) × skala, dibandingkan lebar/tinggi halaman.
  const px = (cm: number, axis: "w" | "h") => {
    const pt = pagePt.current;
    if (!pt) return 0;
    return ((cm * CM_PT) / pt[axis]) * disp[axis];
  };
  const sigBox = layout ? { w: px(layout.signatureWidthCm * sigScale, "w"), h: px(layout.signatureHeightCm * sigScale, "h") } : { w: 0, h: 0 };
  const stampBox = layout ? { w: px(layout.stampSizeCm * stampScale, "w"), h: px(layout.stampSizeCm * stampScale, "h") } : { w: 0, h: 0 };

  const rectOf = (p: Pos, box: { w: number; h: number }) => ({ left: p.x * disp.w - box.w / 2, top: p.y * disp.h - box.h / 2, width: box.w, height: box.h });
  const moveBy = (set: (fn: (p: Pos) => Pos) => void) => (dx: number, dy: number) => {
    if (disp.w < 2) return;
    set((p) => ({ x: clamp(p.x + dx / disp.w), y: clamp(p.y + dy / disp.h) }));
  };

  const sign = async () => {
    setBusy(true);
    try {
      // CSS: asal kiri–atas; PDF: asal kiri–bawah.
      const placement = {
        nx: sigPos.x,
        ny: 1 - sigPos.y,
        scale: sigScale,
        ...(stampUrl && { stamp: { nx: stampPos.x, ny: 1 - stampPos.y, scale: stampScale } }),
      };
      const updated = await api<LetterDetail>(`/letters/${letter.id}/sign`, { method: "POST", body: { version: letter.version, placement } });
      onSigned(updated);
      onClose();
      toast.success(updated.status === "SIGNED" ? `Surat ditandatangani · No. ${updated.number}.` : "Surat ditandatangani & diteruskan ke RW.");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menandatangani.");
    } finally {
      setBusy(false);
    }
  };

  const ready = !loading && Boolean(sigUrl) && Boolean(layout);

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title={stampUrl ? "Letakkan tanda tangan & cap pada PDF" : "Letakkan tanda tangan pada PDF"}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Batal
          </Button>
          <Button loading={busy} onClick={sign} disabled={!ready}>
            Tanda tangani di sini
          </Button>
        </>
      }
    >
      <p className="m-0 mb-3 text-sm text-muted">
        Tarik {stampUrl ? "TTD dan cap" : "TTD"} ke kotak pejabat yang benar, lalu atur besarnya. Ukuran di pratinjau sama dengan hasil di dokumen.
      </p>
      <div className="mb-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <SizeSlider label="Ukuran TTD" value={sigScale} onChange={setSigScale} disabled={!ready} />
        {stampUrl && <SizeSlider label="Ukuran cap" value={stampScale} onChange={setStampScale} disabled={!ready} />}
      </div>
      <div ref={wrapRef} className="relative min-h-[320px] w-full overflow-auto rounded-lg bg-surface-container">
        {loading && <p className="p-6 text-sm text-muted">Memuat PDF…</p>}
        <div className="relative mx-auto my-2" style={{ width: disp.w, height: disp.h }}>
          <canvas ref={canvasRef} className="block border border-outline-variant bg-white shadow-sm" style={{ width: disp.w, height: disp.h }} />
          {ready && stampUrl && (
            <Draggable label="Cap" rect={rectOf(stampPos, stampBox)} onDelta={moveBy(setStampPos)} tone="secondary">
              <img src={stampUrl} alt="Cap RW" className="h-full w-full object-contain" draggable={false} />
            </Draggable>
          )}
          {ready && sigUrl && (
            <Draggable label="TTD" rect={rectOf(sigPos, sigBox)} onDelta={moveBy(setSigPos)} tone="primary">
              <img src={sigUrl} alt="TTD" className="h-full w-full object-contain" draggable={false} />
            </Draggable>
          )}
        </div>
      </div>
    </Modal>
  );
}
