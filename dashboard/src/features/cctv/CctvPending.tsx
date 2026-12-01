import { Check } from "lucide-react";
import { PendingNotice } from "@/components/ui/Page";

const STEPS: { title: string; detail: string; done?: boolean }[] = [
  { title: "Hak akses per wilayah", detail: "Admin RT hanya melihat kamera RT-nya; diatur di menu Admin RT.", done: true },
  { title: "Daftar kamera & lokasi", detail: "Nama, titik pemasangan, dan RT tiap kamera dari pengurus RW." },
  { title: "Perekam (NVR) yang bisa diakses jaringan", detail: "Akses RTSP / ONVIF dari NVR di pos atau balai warga." },
  { title: "Layanan stream di server", detail: "Mengubah RTSP menjadi stream yang bisa diputar di browser & aplikasi (HLS / WebRTC)." },
];

/** Status integrasi CCTV selama kamera belum terhubung. Tidak menampilkan kamera contoh. */
export function CctvPending() {
  return (
    <div className="flex max-w-[820px] flex-col gap-4">
      <PendingNotice title="CCTV belum terhubung">
        Belum ada kamera yang tersambung ke sistem. Tampilan live, putar ulang, dan snapshot aktif setelah langkah di bawah selesai.
      </PendingNotice>
      <ol className="civic-card m-0 flex list-none flex-col gap-0 p-5 md:p-6">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3 border-b border-outline-variant/30 py-3 text-sm">
            <span
              className={`grid size-6 flex-none place-items-center border text-[12px] font-bold ${s.done ? "border-outline-variant bg-primary text-on-primary" : "border-line"}`}
              aria-hidden
            >
              {s.done ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold">
                {s.title}
                <span className="sr-only">{s.done ? " (sudah siap)" : " (belum)"}</span>
              </span>
              <span className="text-[13px] text-muted">{s.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
