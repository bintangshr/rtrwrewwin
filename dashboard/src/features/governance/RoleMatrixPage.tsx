import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { PageBody, PageHeader, Segmented } from "@/components/ui/Page";

const ROLES = [
  { name: "Warga Terdaftar", platform: "Mobile", access: "Surat, iuran RT, SOS, warta, aspirasi. Tanpa CCTV & data warga lain." },
  { name: "Pengurus RT 01–10", platform: "Mobile / Web", access: "Verifikasi surat warga RT, buku data RT, setor billing ke RW." },
  { name: "Ketua & Presidium RW", platform: "Desktop / Mobile", access: "TTD akhir surat, KPI executive, pantau kas 10 RT, kamtibmas." },
  { name: "Sekretariat RW", platform: "Desktop", access: "Register surat, berkas awal, publikasi warta, arsip dinas." },
  { name: "Bendahara RW", platform: "Desktop / Mobile", access: "Generate billing, verifikasi bukti transfer, kwitansi. Tanpa CCTV." },
  { name: "Seksi Keamanan", platform: "Desktop / Mobile", access: "Dispatch SOS, monitoring CCTV NVR, koordinasi satpam." },
  { name: "Satpam Lapangan", platform: "Mobile khusus", access: "Tiket SOS, ronda NFC, upload bukti. Dilarang akses kas & kependudukan." },
] as const;

const FLOWS = {
  surat: {
    title: "Alur Layanan Surat Mandiri",
    steps: ["Warga isi formulir + unggah berkas", "Ketua RT verifikasi / minta revisi", "Ketua RW bubuhkan TTD digital + QR", "Warga unduh PDF sah"],
  },
  kas: {
    title: "Alur Billing Kas RT → RW",
    steps: ["Bendahara RW generate invoice 10 RT", "RT transfer + unggah bukti", "Bendahara verifikasi mutasi", "Kwitansi digital & status lunas"],
  },
  sos: {
    title: "Alur Komando SOS",
    steps: ["Warga tahan tombol SOS 3 detik", "Sirene pos + push ke satpam", "Dispatch & pantau CCTV", "Upload bukti & tiket ditutup"],
  },
} as const;

type FlowKey = keyof typeof FLOWS;

/** Halaman tata kelola RBAC dari proposal Stitch — UI statis untuk demo Pak Kiki. */
export function RoleMatrixPage() {
  const [flow, setFlow] = useState<FlowKey>("surat");
  const active = FLOWS[flow];

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Beranda", to: "/" }, { label: "Tata Kelola" }]}
        title="Matriks Kewenangan & Arsitektur Alur"
      />
      <PageBody>
        <section className="civic-card-hero relative overflow-hidden p-6 md:p-8">
          <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-primary/5 blur-3xl" />
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge tone="hot">Standard Operasional V2.4</Badge>
                <span className="text-xs text-on-surface-variant">Infrastruktur Arikaiva Digitech</span>
              </div>
              <h2 className="m-0 text-2xl font-extrabold tracking-tight text-on-surface md:text-[28px]">
                Matriks Kewenangan & Arsitektur Alur Sistem RW 08
              </h2>
              <p className="mt-2 text-sm text-on-surface-variant">
                Pembagian hak akses Level 4 Strict untuk 7 peran operasional dengan isolasi modul CCTV & kas sesuai PRD Rewwin Civic Prestige.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-2 rounded-2xl bg-surface-container-low px-4 py-3">
                <div className="grid size-9 place-items-center rounded-full bg-primary-container text-on-primary text-xs font-bold">L4</div>
                <div>
                  <div className="eyebrow">Tingkat RBAC</div>
                  <div className="text-sm font-bold text-primary">Level 4 Strict</div>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-2xl bg-surface-container-low px-4 py-3">
                <div className="grid size-9 place-items-center rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold">100</div>
                <div>
                  <div className="eyebrow">Isolasi Satpam</div>
                  <div className="text-sm font-bold text-secondary">Terproteksi</div>
                </div>
              </div>
            </div>
          </div>
          <div className="relative z-10 mt-5 flex flex-wrap gap-2 rounded-2xl bg-surface-container-low/60 p-3">
            <span className="px-2 text-xs font-bold text-on-surface-variant">Cakupan aktor:</span>
            {ROLES.map((r) => (
              <span key={r.name} className="rounded-full bg-surface-container-lowest px-3 py-1 text-xs font-semibold text-primary shadow-sm">
                {r.name}
              </span>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="m-0 text-lg font-bold">Arsitektur Alur Proses Utama</h3>
              <p className="m-0 text-sm text-on-surface-variant">Diagram multi-hop pemrosesan digital antarlini kepengurusan</p>
            </div>
            <Segmented
              label="Alur proses"
              value={flow}
              onChange={setFlow}
              options={[
                { value: "surat", label: "Layanan Surat" },
                { value: "kas", label: "Billing Kas RT" },
                { value: "sos", label: "Komando SOS" },
              ]}
            />
          </div>
          <div className="civic-card p-5 md:p-6">
            <h4 className="m-0 mb-4 text-base font-bold text-primary">{active.title}</h4>
            <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-4">
              {active.steps.map((step, i) => (
                <li key={step} className="relative rounded-2xl bg-surface-container-low p-4">
                  <span className="mb-2 inline-flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-on-primary">
                    {i + 1}
                  </span>
                  <p className="m-0 text-sm font-semibold text-on-surface">{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="m-0 text-lg font-bold">Matriks peran (ringkas)</h3>
          <div className="civic-table-wrap overflow-x-auto p-0">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead>
                <tr>
                  <th className="eyebrow border-b border-outline-variant/50 bg-surface-container-low/60 px-4 py-3 text-left">Peran</th>
                  <th className="eyebrow border-b border-outline-variant/50 bg-surface-container-low/60 px-4 py-3 text-left">Platform</th>
                  <th className="eyebrow border-b border-outline-variant/50 bg-surface-container-low/60 px-4 py-3 text-left">Hak akses & batasan</th>
                </tr>
              </thead>
              <tbody>
                {ROLES.map((r) => (
                  <tr key={r.name} className="border-b border-outline-variant/30 last:border-0">
                    <td className="px-4 py-3.5 font-semibold">{r.name}</td>
                    <td className="px-4 py-3.5 text-on-surface-variant">{r.platform}</td>
                    <td className="px-4 py-3.5 text-on-surface-variant">{r.access}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </PageBody>
    </>
  );
}
