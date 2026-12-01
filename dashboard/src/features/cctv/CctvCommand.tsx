import { Camera, MapPin, Radio, Shield, Siren, Users } from "lucide-react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

const CAMERAS = [
  { id: "cam-01", label: "Portal Utama", zone: "Gerbang Rewwin", status: "Preview" },
  { id: "cam-02", label: "Balai Warga", zone: "Area Komunal", status: "Preview" },
  { id: "cam-03", label: "Pos Induk", zone: "Pos Satpam", status: "Preview" },
  { id: "cam-04", label: "RT 01 Utara", zone: "RT 01", status: "Preview" },
  { id: "cam-05", label: "RT 03 Timur", zone: "RT 03", status: "Preview" },
  { id: "cam-06", label: "RT 05 Selatan", zone: "RT 05", status: "Preview" },
  { id: "cam-07", label: "RT 07 Barat", zone: "RT 07", status: "Preview" },
  { id: "cam-08", label: "Taman Tengah", zone: "Fasilitas Umum", status: "Preview" },
  { id: "cam-09", label: "Parkir Tamu", zone: "Area Parkir", status: "Preview" },
  { id: "cam-10", label: "PJU Blok C", zone: "RT 04", status: "Preview" },
  { id: "cam-11", label: "Selokan Belakang", zone: "RT 08", status: "Preview" },
  { id: "cam-12", label: "Corner RT 10", zone: "RT 10", status: "Preview" },
] as const;

/** UI Pusat Komando (Stitch) — grid NVR siap demo; stream live menyusul saat BE kamera aktif. */
export function CctvCommand() {
  return (
    <div className="flex flex-col gap-6">
      <section className="civic-card gap-0 overflow-hidden p-0">
        <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">
          <div className="flex items-start gap-4">
            <div className="grid size-14 place-items-center rounded-2xl bg-primary-container text-on-primary shadow-md">
              <Shield className="size-8" aria-hidden />
            </div>
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <h2 className="m-0 text-xl font-extrabold tracking-tight md:text-2xl">Posko Induk Keamanan RW 08</h2>
                <Badge tone="done">Wisma Waru Indah</Badge>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <Radio className="size-3.5 text-outline" aria-hidden />
                  Shift operasional: Siaga 24 jam
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3.5 text-outline" aria-hidden />
                  Personil: Pos induk + regu patroli
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled>
              Radar dispatch (segera)
            </Button>
            <Link to="/darurat">
              <Button size="sm" variant="accent">
                <Siren className="size-4" aria-hidden />
                Buka Insiden SOS
              </Button>
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-outline-variant/30 sm:grid-cols-4">
          {[
            { label: "Titik CCTV", value: "12" },
            { label: "NVR terisolasi", value: "Subnet lokal" },
            { label: "Akses warga", value: "Dibatasi" },
            { label: "Status stream", value: "UI preview" },
          ].map((s) => (
            <div key={s.label} className="border-outline-variant/30 px-4 py-3 sm:border-r sm:last:border-r-0">
              <div className="eyebrow">{s.label}</div>
              <div className="mt-1 text-sm font-bold text-on-surface">{s.value}</div>
            </div>
          ))}
        </div>
      </section>

      <div className="civic-callout text-sm text-on-surface-variant">
        Matriks kamera di bawah mengikuti desain Pusat Komando Stitch. Feed RTSP live akan menggantikan kartu preview setelah NVR & layanan stream terhubung.
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {CAMERAS.map((cam) => (
          <article key={cam.id} className="civic-card overflow-hidden p-0">
            <div className="relative flex aspect-video items-center justify-center bg-gradient-to-br from-primary/90 to-primary-container text-on-primary">
              <Camera className="size-10 opacity-70" aria-hidden />
              <span className="absolute left-3 top-3 rounded-full bg-black/35 px-2.5 py-0.5 font-[family-name:var(--font-label)] text-[10px] font-bold uppercase tracking-wide backdrop-blur">
                {cam.status}
              </span>
              <span className="absolute bottom-3 left-3 right-3 truncate font-[family-name:var(--font-label)] text-xs font-semibold">
                {cam.label}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <span className="inline-flex items-center gap-1 text-xs text-on-surface-variant">
                <MapPin className="size-3.5" aria-hidden />
                {cam.zone}
              </span>
              <Badge tone="out">Offline BE</Badge>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
