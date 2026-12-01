# Kontrak API Fase 2 — Peran Baru, Billing RT → RW, Keamanan, SOS, CCTV

Untuk: Arya (Backend & dashboard). Disusun dari `roles-and-access.md` dan `billing-rt-rw.md`.
Semua endpoint di bawah **belum ada**. Konvensi mengikuti API yang sudah jalan: prefix `/api/v1`,
error `{ code, message, details? }`, list `{ items, page, pageSize, total }`, mutasi memakai `version`
untuk optimistic locking, file privat diunduh lewat endpoint ber-token (bukan URL publik),
dan setiap akses data sensitif dicatat lewat `audit()`.

Urutan pengerjaan yang disarankan, satu MR per tahap:

| Tahap | Isi | Bergantung pada |
| --- | --- | --- |
| 1 | Peran & izin RW, akun Satpam, login petugas di HP, audit akses | – |
| 2 | Billing RT → RW | Tahap 1 |
| 3 | Laporan keamanan & penugasan petugas | Tahap 1 |
| 4 | SOS | Tahap 3, project Firebase (FCM) |
| 5 | CCTV | Tahap 1, survei NVR & jaringan |
| 6 | Kritik & saran dengan routing RT/RW | – (bisa paralel) |

---

## Tahap 1 — Peran dan izin

### Model

Pola RT yang sudah ada (jabatan + izin granular + batas izin) dipakai juga untuk RW, supaya
Sekretariat tidak otomatis mendapat akses Bendahara.

```prisma
enum Role {
  RW_ADMIN
  RT_ADMIN
  SECURITY      // Satpam / petugas keamanan, tidak terikat RT
}

enum RwPosition {
  KETUA_RW
  SEKRETARIAT
  BENDAHARA
  SIE_KEAMANAN  // PIC keamanan
  STAF          // izin per akun
}

model User {
  // ...field yang sudah ada
  rwPosition RwPosition?   // diisi bila role = RW_ADMIN
}
```

`RW_ADMIN` yang sudah ada dimigrasikan menjadi `rwPosition = KETUA_RW` supaya perilakunya
tidak berubah.

### Izin baru

| Kunci | Arti | Default |
| --- | --- | --- |
| `rw.letter.sign` | Mengesahkan surat atas nama RW | Ketua RW |
| `rw.letter.process` | Memeriksa & menyiapkan surat, tanpa TTD | Ketua RW, Sekretariat |
| `rw.announcement.send` | Mengirim pengumuman RW | Ketua RW, Sekretariat |
| `rw.household.view` | Melihat data warga semua RT (tanpa NIK lengkap) | Ketua RW, Sekretariat |
| `rw.identity.view` | Melihat NIK lengkap & foto KTP | Ketua RW |
| `rw.billing.manage` | Mengatur tarif, generate & terbitkan tagihan RT | Bendahara |
| `rw.billing.verify` | Memverifikasi setoran RT | Bendahara |
| `rw.finance.view` | Melihat ringkasan billing & tunggakan semua RT | Ketua RW, Bendahara |
| `security.incident.manage` | Menerima laporan/SOS, menugaskan, menutup | Sie Keamanan |
| `security.incident.handle` | Menangani kejadian yang ditugaskan | Satpam (`SECURITY`) |
| `security.incident.view` | Memantau semua kejadian (baca saja) | Ketua RW |
| `cctv.view` | Melihat semua kamera | Ketua RW, Sie Keamanan, Satpam |
| `cctv.manage` | Menambah/mengubah kamera | Sie Keamanan |

`cctv.view_rt` yang sudah ada tetap berlaku untuk pengurus RT.

Admin/Bendahara tidak mendapat `cctv.*`. Satpam tidak mendapat izin apa pun di luar keamanan dan CCTV.

### Endpoint

| Method | Path | Fungsi | Siapa |
| --- | --- | --- | --- |
| GET | `/rw-admins` | Sudah ada. Tambahkan `rwPosition` & `permissions` di respons | Ketua RW |
| PATCH | `/rw-admins/:id` | Ubah `rwPosition`, `title`, izin STAF | Ketua RW |
| GET | `/rw/permissions` | Matriks izin per jabatan RW | Ketua RW |
| PUT | `/rw/permissions` | `{ position, permissions: string[] }` | Ketua RW |
| GET | `/security-officers` | Daftar Satpam | Ketua RW, Sie Keamanan |
| POST | `/security-officers` | `{ name, phone, username }` → password awal, wajib ganti | Ketua RW, Sie Keamanan |
| PATCH | `/security-officers/:id` | Ubah data, `active` | Ketua RW, Sie Keamanan |
| POST | `/security-officers/:id/password` | Reset password | Ketua RW, Sie Keamanan |
| GET | `/me` | Tambahkan `rwPosition`; `modules` ikut peran baru | semua |

### Login petugas dari HP

Login pengurus saat ini dirancang untuk browser: refresh token di cookie httpOnly, diperiksa
`Origin` dashboard, dan token akses berlaku 15 menit. Satpam dan Sie Keamanan perlu bekerja dari HP,
sehingga pola ini tidak bisa dipakai di aplikasi tanpa mengakali pemeriksaan `Origin`.

Usulan: tambahkan mode klien mobile tanpa mengubah perilaku dashboard.

```
POST /auth/login        { identifier, password, client: "mobile" }
  → { accessToken, refreshToken, expiresIn, user }      // refreshToken di body, tanpa cookie

POST /auth/refresh      { refreshToken }                 // mode mobile: tanpa cek Origin
  → { accessToken, refreshToken, expiresIn }             // dirotasi

POST /auth/logout       { refreshToken }
```

Aturan:
- `client: "mobile"` hanya diizinkan untuk peran yang memang perlu bekerja dari HP: `SECURITY` dan
  `RW_ADMIN` dengan `rwPosition = SIE_KEAMANAN`. Peran lain mendapat `403 MOBILE_NOT_ALLOWED`.
- Refresh token yang sudah dirotasi lalu dipakai lagi dianggap bocor: seluruh sesi itu dicabut.
- Endpoint registrasi perangkat untuk petugas: `POST /me/devices`, `DELETE /me/devices`
  dengan bentuk yang sama seperti `/warga/devices`.

---

## Tahap 2 — Billing RT → RW

Rumus, alur, model data, dan kasus tepi ada di [`billing-rt-rw.md`](billing-rt-rw.md).

| Method | Path | Fungsi | Izin |
| --- | --- | --- | --- |
| GET | `/rw-billing/components` | Daftar komponen & tarif | `rw.billing.manage`, `rw.finance.view` |
| POST | `/rw-billing/components` | `{ name, kind, amount, includeExempt, effectiveFrom }` | `rw.billing.manage` |
| PATCH | `/rw-billing/components/:id` | Akhiri (`effectiveTo`) atau ubah komponen yang belum dipakai | `rw.billing.manage` |
| POST | `/rw-billing/generate` | `{ period }` → buat/ganti tagihan `DRAFT` semua RT | `rw.billing.manage` |
| POST | `/rw-billing/issue` | `{ period }` → `DRAFT` jadi `ISSUED`, kirim notifikasi ke RT | `rw.billing.manage` |
| GET | `/rw-billing/bills` | `?period=&rtId=&status=&overdue=` | RW: semua; RT: miliknya (`finance.manage`) |
| GET | `/rw-billing/bills/:id` | Detail + `lines` + riwayat | sama |
| POST | `/rw-billing/bills/:id/void` | `{ version, reason }` | `rw.billing.manage` |
| POST | `/rw-billing/payments` | Multipart: `billIds[]`, `proof`, `note`, `paidAt` (oldest-first) | RT `finance.manage` |
| POST | `/rw-billing/payments/cash` | `{ rtId, billIds[], paidAt, note }` dicatat Bendahara RW | `rw.billing.verify` |
| GET | `/rw-billing/payments` | `?status=&rtId=` | RW / RT miliknya |
| GET | `/rw-billing/payments/:id/proof` | Unduh bukti | RW / RT miliknya |
| POST | `/rw-billing/payments/:id/cancel` | Batal sebelum diverifikasi | RT pembuat |
| POST | `/rw-billing/payments/:id/approve` | `{ version }` → tagihan `PAID`, catat kas RT & RW | `rw.billing.verify` |
| POST | `/rw-billing/payments/:id/reject` | `{ version, note }` | `rw.billing.verify` |
| POST | `/rw-billing/payments/:id/void` | `{ version, reason }` → balik kas kedua sisi | `rw.billing.verify` |
| GET | `/rw-billing/summary` | `?period=` → total tagihan, lunas, terlambat, umur tunggakan per RT | `rw.finance.view` |
| GET | `/rw-billing/reports/export` | `?from=&to=` → Excel | `rw.finance.view` |

Kode error yang perlu ada: `BILL_ALREADY_ISSUED`, `BILL_NOT_OLDEST`, `PERIOD_HAS_NO_COMPONENT`,
`VERSION_CONFLICT`, `PAYMENT_NOT_PENDING`.

---

## Tahap 3 — Laporan keamanan

Laporan keamanan dipisah dari Pengaduan karena alurnya beda: ada penugasan ke petugas, dan
kecepatan respons lebih penting. Kategori `SECURITY` di Pengaduan dihapus dari aplikasi warga
setelah modul ini jalan. Data lama tetap bisa dibaca.

### Model

```prisma
enum IncidentSource   { REPORT  SOS }
enum IncidentStatus   { NEW  ACKNOWLEDGED  ASSIGNED  ON_THE_WAY  HANDLING  RESOLVED  CLOSED  FALSE_ALARM  CANCELLED }
enum IncidentCategory { THEFT  SUSPICIOUS  DISTURBANCE  FIRE  MEDICAL  ACCIDENT  OTHER }
enum IncidentPriority { NORMAL  HIGH  CRITICAL }

model SecurityIncident {
  id            String   @id @db.Uuid
  code          Int      @unique @default(autoincrement())   // KMN-0001 / SOS-0001
  source        IncidentSource
  category      IncidentCategory?
  priority      IncidentPriority
  status        IncidentStatus @default(NEW)
  householdId   String   @db.Uuid
  rtId          String   @db.Uuid
  reporterName  String          // salinan saat lapor
  reporterPhone String          // salinan saat lapor
  address       String          // salinan alamat KK
  description   String?
  locationNote  String?
  latitude      Float?
  longitude     Float?
  accuracyM     Int?
  assigneeId    String?  @db.Uuid
  acknowledgedAt DateTime?
  resolvedAt    DateTime?
  closedAt      DateTime?
  version       Int      @default(0)
  events        SecurityIncidentEvent[]
}

model SecurityIncidentEvent {
  id         String   @id @db.Uuid
  incidentId String   @db.Uuid
  actorId    String?  @db.Uuid   // null = warga
  action     String              // SUBMIT, ACKNOWLEDGE, ASSIGN, STATUS, NOTE, RESOLVE, CLOSE, CANCEL, ESCALATE
  fromStatus IncidentStatus?
  toStatus   IncidentStatus?
  note       String?
  photoKeys  String[]
  createdAt  DateTime @default(now())
}
```

Data pelapor (nama, HP, alamat) **disalin** ke kejadian. Dengan begitu Satpam cukup melihat kejadian
yang ditugaskan kepadanya, tanpa akses ke tabel warga, NIK, atau KK.

### Endpoint warga

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/warga/security-reports/categories` | Daftar kategori + label |
| POST | `/warga/security-reports` | Multipart: `category, description, locationNote?, latitude?, longitude?, photos[] (≤3)` |
| GET | `/warga/security-reports` | Laporan milik KK ini |
| GET | `/warga/security-reports/:id` | Detail + riwayat (tanpa nama petugas lengkap, cukup "Petugas keamanan") |
| GET | `/warga/security-reports/:id/photos/:photo` | Unduh foto |

Rate limit: 5 laporan per jam per KK.

### Endpoint petugas

| Method | Path | Fungsi | Izin |
| --- | --- | --- | --- |
| GET | `/security/incidents` | `?status=&source=&rtId=&assignee=me` | `manage`, `view`; Satpam hanya miliknya |
| GET | `/security/incidents/:id` | Detail + riwayat + foto | sama |
| POST | `/security/incidents/:id/acknowledge` | `{ version }` | `manage` |
| POST | `/security/incidents/:id/assign` | `{ version, assigneeId }` | `manage` |
| POST | `/security/incidents/:id/status` | `{ version, status, note? }` (ON_THE_WAY, HANDLING) | `handle` (yang ditugaskan), `manage` |
| POST | `/security/incidents/:id/resolve` | Multipart: `version, note, photos[]` | `handle`, `manage` |
| POST | `/security/incidents/:id/close` | `{ version, outcome: CLOSED\|FALSE_ALARM, note }` | `manage` |
| POST | `/security/incidents/:id/notes` | `{ note }` | `handle`, `manage` |
| GET | `/security/officers/on-duty` | Satpam aktif untuk penugasan | `manage` |

Transisi status yang valid:

```
NEW → ACKNOWLEDGED → ASSIGNED → ON_THE_WAY → HANDLING → RESOLVED → CLOSED
NEW / ACKNOWLEDGED → FALSE_ALARM
NEW (oleh warga, sebelum ditanggapi) → CANCELLED
```

Transisi lain ditolak dengan `422 INVALID_TRANSITION`.

---

## Tahap 4 — SOS

SOS adalah kejadian dengan `source = SOS` dan `priority = CRITICAL`. Endpoint terpisah karena aturannya
lebih ketat.

| Method | Path | Fungsi |
| --- | --- | --- |
| POST | `/warga/sos` | `{ latitude?, longitude?, accuracyM?, note? }` → kejadian `NEW` |
| POST | `/warga/sos/:id/cancel` | Batal oleh warga, hanya selama status masih `NEW` |
| GET | `/warga/sos/active` | SOS yang masih berjalan milik KK ini (untuk layar status) |

Aturan yang wajib:
1. **Push langsung ke semua penerima** (`security.incident.manage` dan Satpam yang aktif), prioritas
   tinggi, dengan suara khusus di Android (notification channel tersendiri).
2. **Eskalasi berjenjang.** Kalau dalam 60 detik belum ada yang menekan "Terima", kirim ulang push ke
   penerima yang sama ditambah lapis berikutnya (misalnya Ketua RW). Kalau 3 menit belum juga diterima,
   aplikasi warga menyarankan menelepon nomor darurat. WhatsApp API dan SMS gateway tidak termasuk
   scope proposal (D-16), jadi eskalasi hanya lewat push dan telepon. Butuh job berkala (cron/worker),
   tidak cukup dari request saja.
3. **Warga harus tahu statusnya dengan jujur.** Layar SOS di aplikasi menampilkan "Menunggu petugas
   menerima" sampai ada yang menekan Terima, lalu "Petugas menuju lokasi" dan seterusnya.
   Jangan pernah menampilkan "Bantuan sedang datang" sebelum benar-benar ada yang menerima.
4. **Selalu sediakan jalur telepon.** Respons `POST /warga/sos` menyertakan `emergencyContacts`
   (pos satpam, Ketua RW), supaya warga bisa langsung menelepon kalau aplikasi lambat.
5. **Anti tekan tidak sengaja di aplikasi:** tombol ditahan 2 detik, lalu ada hitung mundur 5 detik
   untuk membatalkan sebelum terkirim.
6. **Rate limit:** 3 SOS per jam per KK. Laporan `FALSE_ALARM` dicatat per KK untuk evaluasi pengurus.
7. Lokasi GPS opsional. Kalau izin lokasi ditolak, SOS tetap terkirim dengan alamat KK.

Dibutuhkan sebelum SOS dirilis:
- Project Firebase dan kredensial `FCM_*` di server (pengirim push di `api/src/lib/push.ts` sudah siap)
- `google-services.json` dan `GoogleService-Info.plist` untuk aplikasi
- Daftar nomor darurat dan jadwal jaga dari pengurus

---

## Tahap 5 — CCTV

Alamat RTSP kamera **tidak pernah** dikirim ke aplikasi atau browser. Server menyediakan link tonton
berumur pendek lewat media gateway (misalnya MediaMTX atau go2rtc) yang mengubah RTSP menjadi
HLS/WebRTC.

| Method | Path | Fungsi | Izin |
| --- | --- | --- | --- |
| GET | `/cctv/cameras` | Kamera sesuai wilayah & izin, status online/offline | `cctv.view`, `cctv.view_rt` |
| GET | `/cctv/cameras/:id/stream` | `{ url, protocol: HLS\|WEBRTC, expiresAt }`, berlaku ≤ 5 menit | sama |
| GET | `/cctv/cameras/:id/snapshot` | Gambar JPEG terbaru | sama |
| POST | `/cctv/cameras` | `{ code, name, rtId?, rtspUrl }` (disimpan terenkripsi) | `cctv.manage` |
| PATCH | `/cctv/cameras/:id` | Ubah data / RTSP | `cctv.manage` |
| DELETE | `/cctv/cameras/:id` | Hapus | `cctv.manage` |

- Setiap `stream` dan `snapshot` dicatat di audit log: siapa, kamera mana, kapan.
- Worker health check memperbarui `status` dan `lastSeenAt` tiap 1 menit.
- Rekaman/playback mengikuti kemampuan NVR. Belum dimasukkan ke kontrak sampai merek dan tipe NVR diketahui.
- Warga dan Admin/Bendahara tidak punya akses ke endpoint mana pun di atas.

---

## Tahap 6 — Kritik & saran

Paling ringan: perluas Pengaduan yang sudah ada.

- Tambah `ComplaintCategory.SUGGESTION` (Kritik & saran).
- Tambah `Complaint.target` (`RT` | `RW`), default `RT`. Warga bisa memilih "Tujukan ke RW".
- Pengaduan dengan `target = RW` tampil di dashboard RW dan tidak bisa ditangani RT.
- `GET /warga/complaints/categories` mengembalikan `targets` yang diizinkan per kategori.

---

## Dampak ke aplikasi

| Tahap | Dashboard web | Aplikasi Flutter |
| --- | --- | --- |
| 1 | Kelola jabatan & izin RW, kelola akun Satpam | Login petugas (mode mobile), menu sesuai peran |
| 2 | Bendahara RW: tarif, generate, verifikasi, laporan. RT: tab Setoran ke RW | – |
| 3 | Sie Keamanan: antrean kejadian, penugasan, riwayat | Warga: buat & pantau laporan. Satpam: tugas saya, update status |
| 4 | Panel SOS aktif dengan bunyi peringatan | Warga: tombol SOS & layar status. Petugas: terima SOS, navigasi ke lokasi |
| 5 | Halaman CCTV terhubung API (ganti data contoh) | Petugas: daftar kamera & tonton |
| 6 | Filter target RT/RW | Kategori Kritik & saran, pilihan tujuan |

FE aplikasi Flutter mengerjakan bagian ini setelah endpoint tiap tahap tersedia di server test,
supaya tidak ada tampilan yang memakai data contoh.

## Pertanyaan untuk Arya

1. Setuju `RwPosition` + izin granular, atau lebih suka peran terpisah per fungsi?
2. Setuju mode `client: "mobile"` untuk login petugas, atau ada rencana lain untuk sesi pengurus di HP?
3. Buku kas RW: tabel `RwTransaction` terpisah, atau `Transaction.rtId` dibuat opsional?
4. Eskalasi SOS dan health check CCTV butuh worker/cron. Sudah ada infrastruktur job di server, atau perlu disiapkan?
5. Project Firebase untuk aplikasi ini sudah dibuat? Siapa yang memegang akunnya?
6. Media gateway CCTV dijalankan di server yang sama dengan API, atau terpisah di jaringan lokal dekat NVR?
