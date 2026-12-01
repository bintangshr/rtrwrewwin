import { useCallback, useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import { api, ApiError, fetchImageUrl } from "@/lib/api";
import type { LetterDetail } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Draggable, SizeSlider, trimToInk } from "./signParts";

type Props = {
  letter: LetterDetail;
  open: boolean;
  onClose: () => void;
  onSigned: (updated: LetterDetail) => void;
};

type Layout = {
  signatureHeightCm: number;
  signatureWidthCm: number;
  stampSizeCm: number;
  hasStamp: boolean;
  signatureOffsetXCm: number;
  signatureOffsetYCm: number;
  stampOffsetXCm: number;
  stampOffsetYCm: number;
  /** TTD RT yang sudah dibubuhkan (surat tahap RW): ditampilkan tetap, tidak bisa digeser. */
  rtSigned: Slot | null;
};
/** Geser dari titik penanda (cm, + kanan / bawah) & skala ukuran bawaan — sama dengan yang dipakai server. */
type Slot = { dxCm: number; dyCm: number; scale: number };
/** Posisi penanda di halaman (px tanpa zoom): awal karakter & atas baris. */
type Anchor = { x: number; lineTop: number };

const TOKENS = { rt: "[[TTD_RT]]", rw: "[[TTD_RW]]", stamp: "[[CAP_RW]]", rtSigned: "[[TTD_RT_OK]]" } as const;
/** Sama dengan server (docx-images): cap berpusat di tengah baris penanda, tinggi baris ≈ 0,5 cm. */
const LINE_CM = 0.5;
const round = (v: number) => Math.round(v * 100) / 100;

/** Ganti teks penanda dengan titik kosong lalu ukur posisinya terhadap halaman (seperti gambar menggantikan penanda). */
function takeAnchor(root: HTMLElement, token: string, page: HTMLElement, zoom: number): Anchor | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n as Text;
    const i = text.data.indexOf(token);
    if (i < 0) continue;
    const after = text.splitText(i);
    after.data = after.data.slice(token.length);
    const probe = document.createElement("span");
    probe.textContent = "​";
    after.parentNode!.insertBefore(probe, after);
    const r = probe.getBoundingClientRect();
    const p = page.getBoundingClientRect();
    return { x: (r.left - p.left) / zoom, lineTop: (r.top - p.top) / zoom };
  }
  return null;
}

/**
 * Dialog TTD surat template: dokumen ditampilkan di browser (perkiraan tampilan Word), TTD (dan cap saat tahap RW)
 * bisa digeser & diubah ukurannya. Yang disimpan = geser (cm) dari titik penanda, jadi posisinya ikut penanda di Word.
 */
export function DocSignDialog({ letter, open, onClose, onSigned }: Props) {
  const toast = useToast();
  const docRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [sig, setSig] = useState<{ url: string; aspect: number } | null>(null);
  const [stamp, setStamp] = useState<{ url: string; aspect: number } | null>(null);
  const [rtDone, setRtDone] = useState<{ url: string; aspect: number; anchor: Anchor } | null>(null);
  const [geo, setGeo] = useState<{ ppc: number; zoom: number; sig: Anchor | null; stamp: Anchor | null; pageW: number; pageH: number } | null>(null);
  const [sigSlot, setSigSlot] = useState<Slot>({ dxCm: 0, dyCm: 0, scale: 1 });
  const [stampSlot, setStampSlot] = useState<Slot>({ dxCm: 0, dyCm: 0, scale: 1 });
  const stage = letter.status === "WAIT_RW" ? "rw" : "rt";

  const measure = useCallback(() => {
    const host = docRef.current;
    const wrap = wrapRef.current;
    const page = host?.querySelector<HTMLElement>("section.docx");
    if (!host || !wrap || !page) return null;
    host.style.transform = "none";
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;width:10cm;height:0;visibility:hidden";
    page.appendChild(probe);
    const ppc = probe.offsetWidth / 10;
    probe.remove();
    const pageW = page.offsetWidth;
    const zoom = Math.min(1, (wrap.clientWidth - 16) / pageW);
    host.style.transform = `scale(${zoom})`;
    host.style.transformOrigin = "top left";
    host.style.width = `${pageW}px`;
    // transform tidak mengubah ukuran tata letak: tarik sisa tinggi agar tidak ada ruang kosong di bawah.
    host.style.marginBottom = `${-host.offsetHeight * (1 - zoom)}px`;
    return { ppc, zoom, page, pageW, pageH: page.offsetHeight };
  }, []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const urls: string[] = [];
    setLoading(true);
    setGeo(null);
    (async () => {
      try {
        await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
        const [docRes, rawSig, lay] = await Promise.all([
          api<Response>(`/letters/${letter.id}/sign-preview`, { raw: true }),
          fetchImageUrl("/me/signature/image"),
          api<Layout>(`/letters/${letter.id}/sign-layout`),
        ]);
        urls.push(rawSig);
        const stampRaw = stage === "rw" && lay.hasStamp ? await fetchImageUrl(`/letters/${letter.id}/stamp`) : null;
        if (stampRaw) urls.push(stampRaw);
        const rtRaw = stage === "rw" && lay.rtSigned ? await fetchImageUrl(`/letters/${letter.id}/rt-signature`) : null;
        if (rtRaw) urls.push(rtRaw);
        const [sigImg, stampImg] = await Promise.all([trimToInk(rawSig), stampRaw ? trimToInk(stampRaw) : Promise.resolve(null)]);
        if (!alive || !docRef.current) return;
        docRef.current.innerHTML = "";
        await renderAsync(await docRes.blob(), docRef.current, undefined, { inWrapper: false, breakPages: true, ignoreLastRenderedPageBreak: true });
        if (!alive) return;
        const m = measure();
        if (!m) throw new Error("Dokumen tidak bisa ditampilkan.");
        const sigAnchor = takeAnchor(docRef.current, TOKENS[stage], m.page, m.zoom);
        const stampAnchor = stampImg ? takeAnchor(docRef.current, TOKENS.stamp, m.page, m.zoom) : null;
        const rtAnchor = rtRaw ? takeAnchor(docRef.current, TOKENS.rtSigned, m.page, m.zoom) : null;
        if (rtRaw && rtAnchor) {
          const img = new Image();
          img.src = rtRaw;
          await img.decode();
          setRtDone({ url: rtRaw, aspect: img.naturalWidth / Math.max(1, img.naturalHeight), anchor: rtAnchor });
        } else setRtDone(null);
        setLayout(lay);
        setSig(sigImg);
        setStamp(stampAnchor ? stampImg : null);
        setSigSlot({ dxCm: lay.signatureOffsetXCm, dyCm: lay.signatureOffsetYCm, scale: 1 });
        setStampSlot({ dxCm: lay.stampOffsetXCm, dyCm: lay.stampOffsetYCm, scale: 1 });
        setGeo({ ppc: m.ppc, zoom: m.zoom, sig: sigAnchor, stamp: stampAnchor, pageW: m.pageW, pageH: m.pageH });
      } catch (e) {
        if (!alive) return;
        toast.error(e instanceof ApiError ? e.message : "Gagal menampilkan surat.");
        onClose();
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      requestAnimationFrame(() => setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 0));
    };
  }, [open, letter.id, stage, measure, onClose, toast]);

  // Ukuran gambar seperti server (docx-images `fit`): tinggi bawaan × skala, lebar dibatasi.
  const fitSig = (aspect: number, scale: number) => {
    if (!layout) return { w: 0, h: 0 };
    let h = layout.signatureHeightCm * scale;
    let w = h * aspect;
    const max = layout.signatureWidthCm * scale;
    if (w > max) {
      w = max;
      h = w / aspect;
    }
    return { w, h };
  };
  const sigSize = sig ? fitSig(sig.aspect, sigSlot.scale) : { w: 0, h: 0 };
  /** TTD (bawah gambar di baris penanda, pusat di titik penanda) — sama dengan server. */
  const sigBox = (a: Anchor, slot: Slot, size: { w: number; h: number }, ppc: number) => ({
    left: a.x + (slot.dxCm - size.w / 2) * ppc,
    top: a.lineTop + (slot.dyCm - size.h) * ppc,
    width: size.w * ppc,
    height: size.h * ppc,
  });
  const stampSize = (() => {
    if (!layout || !stamp) return { w: 0, h: 0 };
    let h = layout.stampSizeCm * stampSlot.scale;
    let w = h * stamp.aspect;
    if (w > layout.stampSizeCm * stampSlot.scale) {
      w = layout.stampSizeCm * stampSlot.scale;
      h = w / stamp.aspect;
    }
    return { w, h };
  })();

  // Kotak di koordinat halaman tanpa zoom (overlay ikut di-zoom bersama dokumen).
  const sigRect = geo?.sig && sig ? sigBox(geo.sig, sigSlot, sigSize, geo.ppc) : null;
  const rtRect = geo && rtDone && layout?.rtSigned ? sigBox(rtDone.anchor, layout.rtSigned, fitSig(rtDone.aspect, layout.rtSigned.scale), geo.ppc) : null;
  const stampRect =
    geo?.stamp && stamp
      ? {
          left: geo.stamp.x + (stampSlot.dxCm - stampSize.w / 2) * geo.ppc,
          top: geo.stamp.lineTop + (LINE_CM / 2 + stampSlot.dyCm - stampSize.h / 2) * geo.ppc,
          width: stampSize.w * geo.ppc,
          height: stampSize.h * geo.ppc,
        }
      : null;

  const moveBy = (set: (fn: (s: Slot) => Slot) => void) => (dx: number, dy: number) => {
    if (!geo) return;
    const k = geo.ppc * geo.zoom; // piksel layar per cm
    set((s) => ({ ...s, dxCm: Math.max(-15, Math.min(15, s.dxCm + dx / k)), dyCm: Math.max(-15, Math.min(15, s.dyCm + dy / k)) }));
  };

  const sign = async () => {
    setBusy(true);
    try {
      const body = {
        version: letter.version,
        ...(geo?.sig && {
          layout: {
            signature: { dxCm: round(sigSlot.dxCm), dyCm: round(sigSlot.dyCm), scale: round(sigSlot.scale) },
            ...(stampRect && { stamp: { dxCm: round(stampSlot.dxCm), dyCm: round(stampSlot.dyCm), scale: round(stampSlot.scale) } }),
          },
        }),
      };
      const updated = await api<LetterDetail>(`/letters/${letter.id}/sign`, { method: "POST", body });
      onSigned(updated);
      onClose();
      toast.success(updated.status === "SIGNED" ? `Surat ditandatangani · No. ${updated.number}. Dikirim ke warga.` : "Surat ditandatangani & diteruskan ke RW.");
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Gagal menandatangani.");
    } finally {
      setBusy(false);
    }
  };

  const ready = !loading && Boolean(geo);

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title={stamp ? "Letakkan tanda tangan & cap" : "Letakkan tanda tangan"}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Batal
          </Button>
          <Button loading={busy} onClick={sign} disabled={!ready}>
            Tanda tangani
          </Button>
        </>
      }
    >
      <p className="m-0 mb-3 text-sm text-muted">
        Geser {stamp ? "TTD dan cap" : "TTD"} ke tempatnya, lalu atur besarnya. Tampilan surat di sini perkiraan dari Word; posisi disimpan relatif terhadap
        tempat tanda tangan di surat.
      </p>
      {ready && !geo?.sig && (
        <div role="status" className="civic-callout civic-callout-urgent mb-3 text-sm">
          Template surat ini tidak memuat penanda [{stage === "rw" ? "ttd_rw" : "ttd_rt"}], jadi tanda tangan tidak bisa digeser. Surat tetap bisa ditandatangani.
        </div>
      )}
      <div className="mb-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <SizeSlider label="Ukuran TTD" value={sigSlot.scale} onChange={(v) => setSigSlot((s) => ({ ...s, scale: v }))} disabled={!geo?.sig} />
        {stamp && <SizeSlider label="Ukuran cap" value={stampSlot.scale} onChange={(v) => setStampSlot((s) => ({ ...s, scale: v }))} />}
      </div>
      <div ref={wrapRef} className="relative max-h-[560px] min-h-[320px] w-full overflow-auto rounded-lg bg-surface-container p-2">
        {loading && <p className="absolute left-4 top-4 m-0 text-sm text-muted">Menyiapkan surat…</p>}
        <div ref={docRef} className="relative bg-white shadow-sm [&_section.docx]:!mb-0 [&_section.docx]:relative" />
        {ready && geo && (
          <div
            className="pointer-events-none absolute left-2 top-2 origin-top-left"
            style={{ width: geo.pageW, height: geo.pageH, transform: `scale(${geo.zoom})` }}
          >
            {rtRect && rtDone && <img src={rtDone.url} alt="TTD RT" className="absolute object-contain" style={rtRect} draggable={false} />}
            {stampRect && stamp && (
              <div className="pointer-events-auto">
                <Draggable label="Cap" rect={stampRect} onDelta={moveBy(setStampSlot)} tone="secondary">
                  <img src={stamp.url} alt="Cap RW" className="h-full w-full object-contain" draggable={false} />
                </Draggable>
              </div>
            )}
            {sigRect && sig && (
              <div className="pointer-events-auto">
                <Draggable label="TTD" rect={sigRect} onDelta={moveBy(setSigSlot)} tone="primary">
                  <img src={sig.url} alt="TTD" className="h-full w-full object-contain" draggable={false} />
                </Draggable>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
