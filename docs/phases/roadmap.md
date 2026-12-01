# Roadmap Semua Fase — Rewwin RW 08

Dokumen bersama **PM / SA / BA / FE UI-UX / BE / QA**.  
Sumber: **Proposal Pengembangan Sistem Digital RW 08 Rewwin (versi baru)** + UI Fase 1 di branch `fe_dev`.
Nilai: Rp25 juta pengembangan (termasuk integrasi CCTV software) + Rp500 ribu/bulan server & support (dikelola Arikaiva).

**Status sekarang:** Fase 1 UI (prototype klikable + demo data) **SELESAI**.  
**Belum:** API real, auth server, PDF produksi, push notifikasi, live CCTV.

---

## Ringkasan fase

| Fase | Nama | Owner utama | Output | Status |
|------|------|-------------|--------|--------|
| **0** | Kickoff & kontrak | PM + SA | Scope, role, open decisions terkunci | **Engineering baseline OK** (D-01/05/10); sisa D-xx Open = PIC Go-Live, lihat [`../qa/conflict-resolution.md`](../qa/conflict-resolution.md) |
| **1** | UI prototype | FE UI/UX | APK/PWA demo semua modul inti | **DONE** |
| **1.5** | UAT UX | PM + FE + PIC RW | Feedback signed-off, bug UX | Belum |
| **2** | Backend MVP + wiring FE | BE + FE | Auth + modul inti hidup di API | Belum |
| **3** | Surat resmi, file, CCTV live | BE + FE | Upload real, PDF + **stempel & TTD**, unduh aman, live CCTV (setelah assessment) | Belum |
| **4** | Hardening Go-Live | Full team | UAT teknis, training, deploy, monitoring | Belum |
| **5** | Change Request | PM + client | Fitur baru, WA/SMS, payment gateway, e-sign, Dukcapil | Di luar Rp25jt |

Estimasi proposal: **8–10 minggu** end-to-end. Fase 1 menghemat waktu validasi UX; Fase 2–4 adalah jalur kritis Go-Live.

```mermaid
flowchart LR
  f0[Fase0_Kontrak] --> f1[Fase1_UI_DONE]
  f1 --> f15[Fase15_UAT_UX]
  f15 --> f2[Fase2_API_Wiring]
  f2 --> f3[Fase3_PDF_Stempel_TTD]
  f3 --> f4[Fase4_GoLive]
  f4 --> f5[Fase5_Opsional_CR]
```

---

## Fase 0 — Kickoff & kontrak (SA/BA)

**Tujuan:** satu sumber kebenaran sebelum coding BE besar.

**Deliverable**
- Role & capability matrix: `warga | rt | rw | admin | security | technical_admin` (proposal §10)
- Status machine surat & billing terkunci
- Keputusan open: jenis surat final, template kop, pejabat penandatangan, aset stempel/TTD digital
- Prosedur SOS: siapa PIC, eskalasi
- **Technical assessment CCTV:** merek/tipe NVR/DVR, jumlah kamera, dukungan RTSP/ONVIF, internet lokasi
- API envelope + error code (lihat `frontend-architecture.md`)

**Exit gate**
- PIC RW setuju role, alur surat, format pengesahan (stempel + TTD), dan PIC SOS
- Data perangkat CCTV diterima (boleh paralel, tapi wajib sebelum Fase 3 CCTV live)

---

## Fase 1 — UI prototype (FE) — DONE

**Tujuan:** validasi UX tanpa API.

**Yang sudah ada di FE**
- Flutter Android + Web/PWA
- Shell role-aware + SOS entry
- Surat (submit → RT → revisi → RW → terbit + blok stempel/TTD visual)
- Billing RT→RW, pengumuman, kritik/saran
- Keamanan, SOS, CCTV placeholder
- Profil/logout demo, `DESIGN.md`, demo banner “Data contoh”

**Exit gate:** APK/PWA bisa di-demo ke pengurus — **tercapai**.

**Bukan klaim Fase 1:** production-ready, API selesai, PDF legal.

---

## Fase 1.5 — UAT UX (PM + FE + QA)

**Tujuan:** freeze UX sebelum BE diikat ke layar yang salah.

**FE / UI-UX**
- Sesi demo per role (Warga, RT, RW, Security) — checklist skenario
- Catat friction: label, konfirmasi, empty state, urutan aksi
- Perbaiki copy/flow prioritas tinggi saja (tanpa scope creep modul baru)
- Hapus/kurangi role-switcher demo setelah auth real siap (Fase 2)

**QA checklist (contoh)**
1. Warga ajukan surat → lihat status
2. RT kembalikan + alasan → warga revisi → RT teruskan
3. RW approve → muncul pengesahan stempel/TTD (UI) → unduh placeholder
4. RW buat tagihan → RT upload bukti → RW verifikasi
5. Warga SOS → Security acknowledge/resolve
6. PWA di Chrome + APK di Android kelas menengah

**Exit gate:** daftar “must-fix” ditutup; backlog “nice” masuk Fase 2/5.

---

## Fase 2 — Backend MVP + FE wiring (BE + FE)

**Tujuan:** ganti `DemoStore` dengan API; data real per role/wilayah.

### FE (senior UI/UX + engineer)

| Workstream | Isi |
|------------|-----|
| Network layer | `dio`/`http`, interceptors auth, refresh, error mapping ke UI |
| Repository swap | Interface sudah ada pola demo → implementasi remote |
| Auth UI | Login real; hilangkan role dropdown demo di production build; simpan session aman |
| State | Loading / empty / error / retry di semua list & mutation |
| Capability-driven nav | Menu dari `/me.capabilities`, bukan hardcode role saja |
| Home | Metric dari `/dashboard/summary` (tanpa angka palsu) |
| Surat list/detail/form | Wiring prioritas 1 |
| Billing | Wiring prioritas 2 |
| Info + complaints | Wiring prioritas 3 (+ pengumuman RT, target penerima) |
| Security + SOS | Wiring prioritas 4 (+ PIC petugas, lokasi) |
| Push notifikasi | `firebase_messaging`, register token, deep link ke SOS/surat |
| Role | Pisah `rwAdmin` → `rw` + `admin`; tambah `technical_admin` |
| CCTV data | Daftar kamera per area dari API (tanpa stream dulu) |
| Feature flags | `USE_DEMO_STORE` hanya untuk debug |

**UI/UX Fase 2 (wajib)**
- Error field dari server tampil inline
- Offline/timeout: pesan jelas + coba lagi
- Confirm dialog tetap untuk aksi destruktif/approve
- Jangan tampilkan tombol aksi tanpa capability

### BE (ikuti FE layar)

Lihat [`api-backlog.md`](api-backlog.md) — Prioritas 0→4.

**Exit gate**
- Login → tiap role melihat data sesuai wilayah
- Happy path surat + billing + SOS end-to-end di staging
- SOS memicu push notifikasi ke HP PIC
- OpenAPI/Swagger dibagikan ke FE

---

## Fase 3 — Surat resmi, file, pengesahan, CCTV live (BE + FE)

**Tujuan:** dokumen yang warga unduh = surat sah operasional; CCTV bisa dipantau live.

### Wajib produk
- Upload lampiran real (KK/KTP, foto kejadian; tipe/ukuran terbatas)
- Generate PDF: kop RW, isi, nomor, tanggal
- **Stempel RW 08** + **TTD pejabat** tertanam di PDF saat `approve_and_issue`
- Secure download URL + audit siapa mengunduh
- **CCTV live** untuk perangkat yang lolos assessment: NVR (RTSP/ONVIF) → media server VPS → HLS/WebRTC; akses per role
- (Belum dijanjikan proposal) QR verifikasi status dokumen

### FE
- File picker + progress + retry upload
- Preview lampiran
- Viewer/unduh PDF issued
- Blok pengesahan UI sinkron dengan metadata endorsement dari API
- Admin ringan: status “aset stempel/TTD belum di-upload” jika BE flag missing (jangan fake sukses)

### BE
- Storage privat, virus scan bila ada, checksum
- Template PDF + overlay stempel/TTD dari aset yang dikelola RW
- Idempotency pada issue

**Exit gate:** 1 surat sample dari Warga sampai PDF bertanda stempel+TTD bisa dibuka di HP;
minimal 1 kamera RW tampil live di app untuk role yang berwenang.

Jika perangkat CCTV RW tidak kompatibel, live ditunda sampai RW menyiapkan perangkat
(pengadaan hardware di luar Rp25 juta); data kamera & akses role tetap jalan.

---

## Fase 4 — Hardening & Go-Live

**FE**
- Release build (ProGuard/R8 bila perlu), icon/splash final, versi
- Hapus demo mode dari store release
- Accessibility spot-check, font scale, koneksi lambat
- Crash/reporting minimal (tanpa PII)
- Training deck: screenshot alur per role

**BE / Infra**
- Deploy production, backup, monitoring, rate limit auth
- UAT formal + bug bash
- MoU operasional (support, RPO/RTO)

**QA**
- Regression penuh Prioritas 0–4
- Security smoke: session expiry, akses silang RT, unduh tanpa auth

**Exit gate:** Go-Live checklist bertanda tangan PIC RW + Arikaiva.

---

## Fase 5 — Change Request

Hanya setelah disepakati biaya & jadwal terpisah (proposal §17–§18).

| Item | FE | BE |
|------|----|----|
| WhatsApp / SMS notifikasi | Prefs | Provider berbayar |
| E-sign tersertifikasi | Flow tanda tangan | Vendor |
| Payment gateway | UI bayar | PSP |
| Integrasi Dukcapil / pemerintahan | — | Integrasi pihak ketiga |
| Multi-role per akun | Switcher resmi | Policy |
| Fitur/modul baru, perubahan besar alur | sesuai CR | sesuai CR |

---

## Matriks FE per fase (checklist engineer)

| Area FE | F1 | F1.5 | F2 | F3 | F4 | F5 |
|---------|----|------|----|----|----|-----|
| Design system + shell | x | polish | | | | |
| Demo data / role picker | x | | ganti auth | hapus demo release | | |
| Surat UX penuh | x | UAT | API | PDF/upload | | |
| Stempel+TTD (UI blok) | x | | metadata API | PDF real | | |
| Billing UX | x | UAT | API | | | |
| Pengumuman + saran | x | UAT | API | | | |
| Security + SOS | x | UAT | API | | | |
| Push notifikasi (FCM) | | | wajib | | | |
| CCTV | placeholder | | data kamera | live | | |
| PWA + APK | x | | staging URL | | release | |
| Empty/loading/error | sebagian | | wajib semua | | | |
| Upload progress | mock | | | wajib | | |

---

## Definition of Done per fase

- **F1:** demo berjalan offline/local tanpa BE — **DONE**
- **F1.5:** notul UAT + ticket must-fix closed
- **F2:** staging E2E auth + modul inti tanpa DemoStore + push SOS ke PIC
- **F3:** PDF issued mengandung stempel + TTD; unduh audited; CCTV live (perangkat kompatibel)
- **F4:** production live + training + support window
- **F5:** CR signed

---

## Cara pakai dokumen ini

1. **Arya (BE):** kerjakan API sesuai [`api-backlog.md`](api-backlog.md) mulai Prioritas 0–1.
2. **FE:** jangan wiring besar sebelum F1.5 selesai; parallel boleh stub client terhadap OpenAPI.
3. **PM:** report progress per fase, bukan per “sudah ada UI”.
4. **QA:** pakai exit gate di atas sebagai acceptance.

## Referensi

- [`../../mobile/DESIGN.md`](../../mobile/DESIGN.md) — arah visual + aturan pengesahan
- [`../frontend-architecture.md`](../frontend-architecture.md) — struktur Flutter
- [`../frontend-design-spec.md`](../frontend-design-spec.md) — inventory layar
- [`../user-flows.md`](../user-flows.md) — alur pengguna
- [`../requirements-traceability.md`](../requirements-traceability.md) — map proposal
- [`../open-decisions.md`](../open-decisions.md) — keputusan yang masih open
- [`api-backlog.md`](api-backlog.md) · [`fe-uiux-backlog.md`](fe-uiux-backlog.md)
