# Requirements Traceability — Rewwin RW 08

## Status dokumen

- Status: Draft untuk review PIC RW 08
- Sumber: **Proposal Pengembangan Sistem Digital RW 08 Rewwin (versi baru, Sep 2026)** +
  MoU/Perjanjian Kerja Sama (detail data, garansi, maintenance)
- Nilai: **Rp25.000.000** pengembangan + **Rp500.000/bulan** operasional server & support
- Estimasi: **8–10 minggu** (menyesuaikan kesiapan data, server, perangkat CCTV, dan UAT)
- Kanal produk: **Flutter** — Android APK (utama) + Web/PWA
- Bahasa UI: Bahasa Indonesia
- Baseline keputusan engineering: [`open-decisions.md`](open-decisions.md)

## Status UI Fase 1 (prototype) terhadap proposal

| Proposal | UI Fase 1 | Gap menuju Go-Live |
|----------|-----------|--------------------|
| §3 Surat | Submit → RT → revisi → RW → terbit + blok stempel & TTD visual | Upload real, generate PDF, unduh aman |
| §4 Billing RT → RW | Buat / bayar mock / verifikasi | Master RT, tunggakan, rekap & laporan |
| §5 Pengumuman | List, detail, buat (RW) | **Pengumuman RT**, kategori, **target penerima** |
| §6 Kritik, saran & laporan | Form + riwayat status | Kategori proposal, lampiran, tanggapan pengurus |
| §7 Security & incident | Form + detail + status | Kategori, lokasi, foto, **PIC/petugas** |
| §8 Emergency / SOS | Kirim + riwayat + inbox petugas | Lokasi, **notifikasi ke PIC (FCM)** |
| §9 CCTV | Placeholder “Siap integrasi” | Data kamera/area, akses per role, **live stream** (setelah assessment) |
| §10 Role | Warga, RT, RW/Admin, Security (demo) | Pisah **RW** dan **Admin/Bendahara**, tambah **Technical Admin** |
| §11 Dashboard | Beranda role-aware (metrik contoh) | Data warga/RT, emergency report, aktivitas sistem |

## Keputusan produk

Satu codebase Flutter untuk semua role. Menu, data, dan aksi dikendalikan role (Fase 1)
lalu `capabilities[]` dari backend (Fase 2+). Server, database, deployment, backup, dan
monitoring **disediakan dan dikelola Arikaiva** (proposal §12); RW tidak menyediakan
server sendiri.

Role (proposal §10):

| Role | Kode API | Akses |
|------|----------|-------|
| Warga | `warga` | Pengajuan surat, informasi, kritik/saran, laporan, SOS |
| RT | `rt` | Verifikasi warga, surat, billing RT, informasi RT |
| RW | `rw` | Approval surat, monitoring RT, billing, informasi |
| Admin/Bendahara | `admin` | Master data, billing, pembayaran, laporan |
| Security/Petugas | `security` | Security report, emergency, monitoring CCTV terkait |
| Technical Admin | `technical_admin` | Pengelolaan teknis sistem (bukan data operasional warga) |

FE Fase 1 masih menggabungkan RW dan Admin sebagai `rwAdmin` dan belum punya Technical
Admin; dipisah saat wiring Fase 2.

## Matriks scope

### A. Authentication dan akses

Sumber: Proposal §10, §13.

- Pengguna login dan logout; session kedaluwarsa kembali ke login dengan pesan jelas.
- Setelah login, sistem mengambil role, wilayah RT, dan capability dari backend.
- Menu, route, dan aksi tanpa kewenangan tidak bisa diakses dengan mengubah navigasi client.
- Warga tidak dapat membaca data warga lain; RT tidak dapat mengakses data di luar RT-nya.
- Akses administrator dikelola dan tercatat.
- Password tidak pernah ditampilkan atau dicatat dalam log.

### B. Digitalisasi surat

Sumber: Proposal §3.

Alur: **Warga → RT → RW → Surat Terbit → Warga**

- Warga memilih jenis surat, mengisi formulir digital, mengunggah dokumen pendukung, lalu
  mengirim pengajuan.
- RT memverifikasi; jika salah, mengembalikan ke Warga untuk revisi dengan alasan.
- **Persetujuan RT** = aksi `escalate_to_rw` (pengajuan masuk antrean RW).
- RW memeriksa; jika salah, mengembalikan ke RT dengan alasan.
- **Persetujuan RW + pengesahan** = aksi `approve_and_issue`: status `Dokumen Terbit`,
  stempel RW 08 + TTD pejabat wajib.
- Sistem **generate PDF**; Warga dapat **download surat**.
- Monitoring status dan riwayat pengajuan tersedia untuk Warga dan pengurus.
- Setiap pengembalian memiliki alasan, timestamp, pelaku, dan target role.
- Tidak ada integrasi Dukcapil/Kelurahan/Kecamatan.

Status surat MVP (selaras FE + [`phases/api-backlog.md`](phases/api-backlog.md)):

- `ditinjau_rt` — antrean RT.
- `perlu_revisi_warga` — Warga memperbaiki data/lampiran.
- `ditinjau_rw` — sudah disetujui RT, antrean RW (alias legacy `diteruskan_ke_rw`).
- `perlu_koreksi_rt` — RW mengembalikan ke RT.
- `dokumen_terbit` — disetujui dan disahkan RW, PDF tersedia.

Belum dijanjikan proposal: status `ditolak` final dan QR verifikasi (lihat open decisions).

Jenis surat disesuaikan kebutuhan RW 08 (daftar final dari PIC).

### C. Billing iuran RT → RW

Sumber: Proposal §4. Billing kewajiban RT kepada RW, **bukan** billing individual warga.

Alur: **RW/Admin → Billing → RT → Pembayaran → Verifikasi → Lunas**

- Master data RT.
- Penentuan nominal dan periode; generate billing ke satu atau beberapa RT; jatuh tempo.
- RT melihat tagihan RT-nya dan mengunggah bukti pembayaran.
- Admin/Bendahara atau RW memverifikasi pembayaran.
- Monitoring status pembayaran dan **tunggakan**.
- **Rekap dan laporan billing** per periode/RT.
- Payment gateway tidak termasuk.

### D. Pengumuman dan informasi

Sumber: Proposal §5.

- Pengumuman **RW** dan pengumuman **RT** (RT hanya untuk wilayahnya).
- Kategori: kegiatan, lingkungan, administrasi.
- **Target penerima**: seluruh RW, RT tertentu, atau role tertentu.
- Riwayat pengumuman.

### E. Kritik, saran, dan laporan warga

Sumber: Proposal §6.

- Tipe: kritik/saran atau laporan warga.
- Kategori: Lingkungan, Kebersihan, Infrastruktur, Pelayanan, Fasilitas umum, Keamanan.
- Deskripsi dan lampiran.
- Status laporan, tanggapan pengurus, riwayat.

### F. Security dan incident reporting

Sumber: Proposal §7.

- Laporan kejadian dengan kategori, lokasi, deskripsi, foto/dokumentasi.
- Kategori contoh: gangguan keamanan, orang mencurigakan, kehilangan, kerusakan fasilitas,
  gangguan lingkungan, keadaan darurat.
- Status penanganan dan **PIC/petugas** yang ditugaskan.
- Riwayat kejadian.

### G. Emergency / SOS

Sumber: Proposal §8.

- Tombol/menu emergency, detail kejadian, informasi lokasi bila tersedia.
- **Notifikasi kepada PIC** (push notification via FCM).
- Status penanganan dan riwayat.
- Mekanisme operasional (siapa PIC, jam jaga, eskalasi) mengikuti prosedur keamanan RW.

### H. CCTV monitoring

Sumber: Proposal §9. **Integrasi software termasuk Rp25 juta.**

- Data kamera, data lokasi kamera, pengelompokan per area.
- Akses monitoring berdasarkan role.
- Integrasi dengan CCTV/NVR yang kompatibel; live menyesuaikan kemampuan perangkat dan
  jaringan, berdasarkan **technical assessment**.
- Tidak termasuk pengadaan kamera, NVR/DVR, hard disk, switch/PoE, kabel, tiang/bracket,
  dan instalasi fisik.

### I. User, role, dan master data

Sumber: Proposal §10.

- Admin mengelola akun: buat, ubah, nonaktifkan, cari; menetapkan role dan RT.
- RT memverifikasi data warga di wilayahnya.
- Master data RT, warga, jenis surat, kategori laporan/kejadian, parameter billing, kamera.
- Technical Admin mengelola konfigurasi teknis tanpa akses operasional yang tidak perlu.
- Aksi administratif penting meminta konfirmasi dan tercatat di audit activity.

### J. Dashboard dan reporting

Sumber: Proposal §11.

- Data warga dan RT; pengajuan surat dan status approval.
- Billing RT, pembayaran, tunggakan.
- Kritik & saran, laporan keamanan, emergency report.
- Aktivitas sistem.
- Ringkasan sesuai role dan wilayah; filter periode, RT, modul, status.

### K. Server, keamanan data, dan implementasi

Sumber: Proposal §12–§14, §16–§17.

- Server aplikasi, database, deployment, konfigurasi keamanan, backup, monitoring, dan
  maintenance infrastruktur dikelola Arikaiva.
- Data RW tidak diberikan ke pihak lain tanpa persetujuan RW (detail di MoU).
- Tahapan: requirement → UI/UX → development → integrasi → deployment → testing → UAT →
  training → Go-Live.
- Bug pada fungsi dalam scope ditangani sesuai garansi; fitur/alur/integrasi baru = Change
  Request.

## Tidak termasuk (proposal §18)

- Pengadaan CCTV, NVR/DVR, hard disk CCTV, perangkat jaringan, kabel dan instalasi fisik,
  hardware tambahan.
- Internet RW.
- Payment gateway.
- WhatsApp API berbayar dan SMS Gateway.
- Integrasi Dukcapil/government system.
- Certified Electronic Signature.
- Fitur baru di luar scope proposal.

Tidak disebut di proposal baru (asumsi: tidak termasuk, perlu konfirmasi): publikasi
Google Play Store dan build iOS production.

Permintaan di luar scope: request → analisis → estimasi → persetujuan → development.

## Definition of Ready sebelum coding

- PIC RW menyetujui role, wilayah, dan matriks hak akses.
- Format jenis surat, kop, pejabat penandatangan, aset stempel/TTD tersedia.
- Aturan billing RT → RW (nominal, periode, bukti) disepakati.
- Kategori laporan/kejadian dan prosedur SOS (PIC, eskalasi) disepakati.
- Data perangkat CCTV/NVR tersedia untuk technical assessment.
- Endpoint/API contract dan error contract direview.
- Skenario UAT awal disetujui.
