# Open Decisions dan Approval Gate — Rewwin

Dokumen ini mencegah coding berjalan dengan asumsi yang belum disepakati.

**Update keputusan (Arikaiva engineering baseline, Sep 2026):** beberapa item di bawah
sudah dikunci agar FE Fase 1 + backlog BE tidak bentrok. Item yang masih Open tetap
butuh konfirmasi PIC RW untuk Go-Live, tetapi **tidak memblokir** kontrak API MVP.

## Status keputusan

- **Open** — belum baseline Go-Live (boleh asumsi engineering sementara).
- **Proposed** — rekomendasi, menunggu PIC.
- **Approved** — baseline implementasi FE/BE.
- **Deferred** — ditunda, bukan blocker MVP.

---

## Keputusan bisnis

### D-01 — Kanal produk

- Status: **Approved** (engineering baseline)
- Keputusan: **satu codebase Flutter** → **Android APK** (kanal utama) + **Web/PWA**
  (shell sempit, max ~720px). iOS scaffold boleh ada; polish iOS production = Deferred.
- Bukan: Kotlin/Compose native-only (dokumen lama diganti; lihat disclaimer arsitektur).
- Owner: Arikaiva PM/SA (konfirmasi PIC RW saat UAT)

### D-02 — Identitas aplikasi

- Status: Proposed
- Aset: logo di `mobile/assets/brand/rewwin-rw08-logo.png` / `docs/assets/`.
- Nama UI sementara: **Rewwin RW 08**. Icon/splash final menunggu PIC.
- Owner: PIC RW

### D-03 — Model akun

- Status: Open (asumsi MVP)
- Asumsi engineering: satu akun = satu role aktif; identifier bebas string di prototype.
- Production: HP/NIK/username dikunci PIC + SA.
- Owner: PIC RW + Arikaiva SA

### D-04 — Struktur wilayah dan permission

- Status: Open (asumsi MVP)
- Asumsi: `role + rtId` (contoh demo RT 02); backend sumber kebenaran.
- Capability list masuk kontrak `/me` (Fase 2); FE Fase 1 masih role-hardcode.
- Owner: Ketua RW/PIC

### D-05 — Workflow surat

- Status: **Approved** (engineering baseline = FE Fase 1)

**Happy path**

```text
Warga submit → ditinjau_rt
  → (opsional) perlu_revisi_warga → submit ulang → ditinjau_rt
  → escalate_to_rw → ditinjau_rw
  → approve_and_issue → dokumen_terbit
       (+ endorsement: stempel RW 08 + TTD pejabat WAJIB)
```

**Cabang**

- RT `return_to_citizen` → `perlu_revisi_warga` (reason wajib)
- RW `return_to_rt` → `perlu_koreksi_rt` (reason wajib) → RT lanjut lagi ke `ditinjau_rt`

**Tidak dipakai di MVP UI (Deferred / opsional F2+)**

- Status terpisah `disetujui_rw` sebelum terbit (digabung ke `approve_and_issue`)
- Status `ditolak` (belum ada CTA di FE)
- Label legacy `diteruskan_ke_rw`: bila muncul di data lama, **diperlakukan sebagai antrean RW**
  (`ditinjau_rw`); jangan buat step UI terpisah

Owner: Ketua RW + perwakilan RT (SLA/reject final bisa ditambah tanpa merusak happy path)

### D-06 — Jenis dan format surat + pengesahan

- Status: **Approved sebagian**
- Approved: saat `dokumen_terbit`, dokumen resmi **wajib stempel RW 08 + TTD pejabat**.
  UI prototype menampilkan blok pengesahan; PDF produksi = Fase 3.
- Open: daftar jenis surat final, kop resmi, nomor surat, aset file stempel/TTD digital.
- QR/barcode: **Deferred** (Fase 3+ bila disepakati); bukan blocker MVP.
- Owner: PIC administrasi RW

### D-07 — Kebijakan dokumen dan file

- Status: Open (asumsi MVP)
- Asumsi: PDF/JPG/PNG, max ~5 MB (copy UI), private storage di Fase 3.
- Owner: PIC RW + SA

### D-08 — Aturan penagihan RW → RT

- Status: Open (asumsi = FE demo)
- Asumsi: tagihan RW→RT, nominal integer, bukti manual, verifikasi RW.
- Owner: Bendahara RW

### D-09 — Bukti dan verifikasi pembayaran

- Status: Open (asumsi = FE: unpaid → paid_pending_verify → paid)
- Owner: Bendahara RW

### D-10 — Role pengguna

- Status: **Approved** (mengikuti proposal baru §10)
- Role: `warga | rt | rw | admin | security | technical_admin`
  - `admin` = Admin/Bendahara (master data, billing, pembayaran, laporan)
  - `technical_admin` = pengelolaan teknis sistem, bukan data operasional warga
- Menggantikan baseline lama `rw_admin` (RW dan Admin digabung). FE Fase 1 masih
  `rwAdmin`; dipisah saat wiring Fase 2.
- Owner: PIC RW + Arikaiva

### D-13 — QR/barcode verification

- Status: **Deferred**
- Tidak disebut di proposal baru. Tidak ditampilkan di FE; bisa jadi CR setelah template PDF dikunci.
- Owner: PIC + SA

### D-14 — CCTV live

- Status: **Approved scope, Open teknis**
- Integrasi software CCTV termasuk Rp25 juta (proposal §9). Live mengikuti kemampuan
  perangkat dan jaringan, berdasarkan technical assessment.
- Hardware (kamera, NVR/DVR, HDD, switch/PoE, kabel, instalasi) = tanggung jawab RW.
- Butuh dari RW: merek/tipe NVR/DVR, jumlah & lokasi kamera, dukungan RTSP/ONVIF,
  internet di lokasi (upload), akses jaringan (IP publik / port forwarding / VPN).
- Jika perangkat tidak kompatibel: data kamera & akses role tetap dikirim; live menunggu
  perangkat pengganti dari RW.
- Owner: PIC RW (data perangkat) + Arikaiva SA (assessment)

### D-15 — Server dan hosting

- Status: **Approved** (proposal §12, §16)
- Server, database, deployment, backup, monitoring dikelola Arikaiva.
- Operasional Rp500.000/bulan setelah Go-Live.
- Owner: Arikaiva

### D-16 — Push notifikasi

- Status: **Approved**
- Kanal: **FCM** (gratis, dikirim dari server Arikaiva). Wajib untuk SOS → PIC (proposal §8).
- WhatsApp API berbayar dan SMS Gateway tidak termasuk (proposal §18).
- Open: daftar PIC penerima SOS dan eskalasi bila tidak direspons.
- Owner: PIC keamanan RW + Arikaiva

### D-17 — Pengumuman RT dan target penerima

- Status: **Approved scope** (proposal §5)
- RT boleh membuat pengumuman untuk wilayahnya; pengumuman punya target penerima.
- FE Fase 1 baru RW yang bisa membuat pengumuman; ditambah di Fase 2.
- Owner: PIC RW

### D-18 — Play Store dan iOS

- Status: Open
- Proposal baru tidak menyebut publikasi Play Store maupun iOS production.
  Asumsi: APK distribusi langsung + PWA; Play Store/iOS = CR bila diminta.
- Owner: PIC RW + Arikaiva PM

---

## Approval gate sebelum Go-Live

Wajib approved PIC (boleh setelah staging):

- [ ] D-02 nama/icon final
- [ ] D-03 identifier login production
- [ ] D-04 daftar RT real
- [ ] D-06 aset stempel/TTD + template kop
- [ ] D-07/D-08/D-09 nominal & file policy final
- [ ] D-14 data perangkat CCTV + hasil assessment
- [ ] D-16 daftar PIC penerima SOS

Engineering boleh lanjut Fase 2 API dengan baseline D-01/D-05/D-06(pengesahan)/D-10/D-15/D-16.
