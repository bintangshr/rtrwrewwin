# Usulan kontrak API dari FE — Oktober 2026

Untuk: Arya (BE). Dari: tim FE (dashboard + mobile).
Dasar: Proposal Rewwin 08 (Rp25 juta, 8–10 minggu) §6, §7, §9, §10, §11 dan audit QA 9 Okt (`docs/qa/qa-audit-menyeluruh-2026-10-09.md`).

Dokumen ini **usulan**, bukan keputusan. Nama field, enum, dan path boleh diubah. Yang penting bagi FE: bentuk respons, aturan izin, dan kode error disepakati sebelum dikerjakan, supaya FE bisa mulai paralel memakai mock.

Semua usulan mengikuti konvensi API yang sudah ada:

- Prefix `/api/v1`, `Authorization: Bearer <access>`.
- Error `{ code, message, details? }`; 422 `details: [{ path, message }]`.
- Daftar `{ data: T[], meta: { page, pageSize, total } }`.
- Ubah data memakai `version` (409 `CONFLICT` bila basi). Dashboard sudah memuat ulang semua data saat 409.
- Tanggal ISO UTC. FE menampilkan dalam WIB.

## Ringkasan prioritas

| # | Item | Proposal | Prioritas | FE siap setelah kontrak |
|---|------|----------|-----------|-------------------------|
| 1 | Laporan kejadian keamanan + PIC | §7, §11 | Tinggi (scope inti belum ada) | Dashboard + mobile |
| 2 | Role Petugas Keamanan & Technical Admin | §10 | Tinggi | Dashboard + mobile |
| 3 | Jenis masukan (kritik / saran / laporan) + kategori sesuai proposal | §6 | Tinggi | Dashboard + mobile |
| 4 | Kategori pengumuman | §5 | Sedang | Dashboard + mobile |
| 5 | Refresh token pengurus untuk aplikasi mobile | — | Tinggi (mode pengurus di PWA tidak bisa login ulang) | Mobile |
| 6 | Push ke HP pengurus | §8 "Notifikasi kepada PIC" | Tinggi | Mobile |
| 7 | Pengurus yang juga warga (tautan User ↔ KK) | — | Sedang | Dashboard + mobile |
| 8 | CCTV: data kamera + stream | §9 | Menunggu perangkat RW | Dashboard + mobile |
| 9 | Preferensi notifikasi pengurus | §8 | Rendah | Dashboard |
| 10 | Sisa temuan audit sisi BE | — | Lihat §10 | — |

---

## 1. Laporan kejadian keamanan (Incident) + PIC

Proposal §7: laporan kejadian, kategori, lokasi, deskripsi, foto, status penanganan, PIC/petugas, riwayat. Berbeda dari **Darurat/SOS** (sudah ada, sekali tekan) dan **Pengaduan** (aspirasi umum).

### Model

```prisma
enum IncidentCategory {
  DISTURBANCE      // Gangguan keamanan
  SUSPICIOUS       // Orang mencurigakan
  LOSS             // Kehilangan
  FACILITY_DAMAGE  // Kerusakan fasilitas
  ENVIRONMENT      // Gangguan lingkungan
  EMERGENCY        // Keadaan darurat
  OTHER
}

enum IncidentStatus {
  REPORTED     // baru masuk
  ASSIGNED     // sudah ada PIC
  IN_PROGRESS  // PIC menangani
  RESOLVED     // selesai (wajib catatan)
  CLOSED_INVALID // tidak valid / duplikat (wajib catatan)
}

model Incident {
  id           String           @id @default(uuid()) @db.Uuid
  code         Int              @unique @default(autoincrement()) // tampil "KJD-0001"
  rtId         String           @db.Uuid
  reporterKind String           // "WARGA" | "STAFF"
  householdId  String?          @db.Uuid  // bila dilaporkan warga
  reportedById String?          @db.Uuid  // bila dilaporkan pengurus/petugas
  category     IncidentCategory
  title        String
  description  String
  location     String?          // teks bebas, mis. "Pos ronda Jl. Mawar"
  lat          Float?
  lng          Float?
  occurredAt   DateTime         // waktu kejadian (bisa beda dari createdAt)
  status       IncidentStatus   @default(REPORTED)
  assigneeId   String?          @db.Uuid  // PIC (User)
  emergencyId  String?          @db.Uuid  // opsional: dibuat dari peringatan darurat
  version      Int              @default(0)
  createdAt    DateTime         @default(now())
  updatedAt    DateTime         @updatedAt
  events       IncidentEvent[]  // riwayat: REPORT, ASSIGN, START, NOTE, RESOLVE, CLOSE_INVALID (+ foto per event)
}
```

Foto: maks. 3 per event, JPG/PNG ≤ 5 MB, EXIF lokasi dihapus. Aturannya sama dengan foto pengaduan.

### Endpoint

| Method | Path | Siapa | Catatan |
|--------|------|-------|---------|
| GET | `/incidents?status&category&rtId&assignee=me&q&page&pageSize` | Pengurus dengan izin `incident.view`, Petugas | RT hanya melihat RT-nya; RW dan Petugas melihat semua. `meta` + `{ open, mine }` untuk badge |
| GET | `/incidents/:id` | idem | Detail + `events[]` + `reporter` (nama, RT, No. HP untuk pengurus) + `assignee` + `can: { assign, start, resolve, close }` |
| POST | `/incidents` (multipart) | Pengurus/Petugas | Lapor dari dashboard/HP petugas |
| POST | `/warga/incidents` (multipart) | Warga terverifikasi | Dari aplikasi warga |
| GET | `/warga/incidents` | Warga | Riwayat laporan KK sendiri (tanpa data PIC selain nama) |
| POST | `/incidents/:id/assign` `{ assigneeId, version }` | Ketua RW / Ketua RT / Koordinator keamanan | Hanya ke user dengan izin `incident.handle` |
| POST | `/incidents/:id/start` `{ version }` | PIC | |
| POST | `/incidents/:id/notes` (multipart) `{ note }` | PIC / penugas | Tanggapan + foto |
| POST | `/incidents/:id/resolve` (multipart) `{ note, version }` | PIC / penugas | `note` wajib |
| POST | `/incidents/:id/close-invalid` `{ note, version }` | Penugas | `note` wajib |
| GET | `/incidents/assignees?rtId` | Penugas | Daftar calon PIC (id, nama, jabatan, RT) |

### Notifikasi

- Laporan baru → push ke Petugas + pengurus RT terkait (lihat §6).
- Ditugaskan → push ke PIC.
- Selesai / tidak valid → notifikasi warga pelapor (`type: INCIDENT`, enum `NotificationType` ditambah).

### Ringkasan (proposal §11)

`GET /dashboard/summary` (atau field tambahan di endpoint yang ada): `incidents: { open, today, byCategory[] }`.

---

## 2. Role Petugas Keamanan & Technical Admin

Proposal §10: "Security/Petugas — security report, emergency, monitoring terkait" dan "Technical Admin — pengelolaan teknis sistem".

Usulan paling ringan, tanpa mengubah `Role`:

- **Petugas Keamanan:** `Role.RW_ADMIN` atau `RT_ADMIN` dengan `position: SECURITY` (enum `Position` ditambah). Modul: `emergencies`, `incidents`, `cctv`. Tidak ada akses surat, keuangan, data warga (selain nama, alamat, No. HP pelapor di kejadian yang ditangani).
- **Technical Admin:** `Role.TECH_ADMIN` (baru) tanpa akses data warga. Modul: audit log, status sistem (versi, backup terakhir, kesehatan DB/storage), kelola akun pengurus RW (reset password), konfigurasi CCTV. **Tidak** bisa membaca NIK, KTP, surat, atau keuangan.
- `me.modules` dan `me.settingsSections` tetap jadi sumber kebenaran menu. FE tidak menebak dari role.
- Izin baru di `rbac.ts`: `incident.view`, `incident.handle`, `incident.assign`, `cctv.view_all`, `system.view`.

Endpoint akun:

- `POST /security-officers`, `GET /security-officers`, `PATCH /security-officers/:id` (Ketua RW). Bentuknya mengikuti `/rw-admins`.
- `GET /system/status` (TECH_ADMIN): `{ version, commit, dbOk, storageOk, lastBackupAt, lastBackupOk, queueDepth }`. Ini sekaligus menjawab poin "backup & monitoring" di proposal §12–13 yang belum terlihat oleh RW.

---

## 3. Jenis masukan & kategori sesuai proposal

Proposal §6 membedakan **kritik dan saran** dari **laporan warga**. Contoh kategorinya: Lingkungan, Kebersihan, Infrastruktur, Pelayanan, Fasilitas umum, Keamanan.

Saat ini `Complaint` hanya punya `category`: `FACILITY, CLEANLINESS, DRAINAGE, SECURITY, ORDER, OTHER`.

Usulan:

```prisma
enum ComplaintType { CRITIQUE SUGGESTION REPORT }

enum ComplaintCategory {
  ENVIRONMENT     // Lingkungan
  CLEANLINESS     // Kebersihan
  INFRASTRUCTURE  // Infrastruktur (jalan, drainase, penerangan)
  SERVICE         // Pelayanan (pengurus, administrasi)
  FACILITY        // Fasilitas umum
  SECURITY        // Keamanan
  OTHER
}

model Complaint {
  type ComplaintType @default(REPORT)
  // ...
}
```

Migrasi data lama:

| Lama | Baru |
|------|------|
| `DRAINAGE` | `INFRASTRUCTURE` |
| `ORDER` | `ENVIRONMENT` |
| lainnya | sama |

- Kritik/saran **tidak wajib foto dan lokasi**. Statusnya cukup `NEW → DONE` ("ditanggapi") dengan tanggapan wajib.
- Filter baru: `GET /complaints?type=`, `GET /warga/complaints?type=`.
- Respons menambah `type` dan `typeLabel`.

FE akan mengubah form warga menjadi pilihan jenis lebih dulu (Kritik / Saran / Laporan). Kategori hanya ditampilkan untuk Laporan.

---

## 4. Kategori pengumuman

Proposal §5: informasi kegiatan, lingkungan, administrasi.

```prisma
enum AnnouncementCategory { GENERAL EVENT ENVIRONMENT ADMINISTRATION SECURITY }
model Announcement { category AnnouncementCategory @default(GENERAL) }
```

- Kategori wajib di `POST` dan `PATCH /announcements`.
- Filter `GET /announcements?category=` dan `GET /warga/announcements?category=`.
- Respons menambah `category` dan `categoryLabel`.

---

## 5. Refresh token pengurus untuk aplikasi mobile

Saat ini `/auth/login` dan `/auth/refresh` mengirim refresh token **hanya** lewat cookie httpOnly. Ini benar untuk dashboard. Aplikasi mobile terpaksa mem-parse header `Set-Cookie` dan mengirim `Origin` buatan. Akibatnya:

- Di PWA (web), `Set-Cookie` tidak bisa dibaca JavaScript, jadi mode pengurus di PWA gagal setelah access token habis.
- Bergantung pada pemeriksaan `Origin` yang dipalsukan klien.

Usulan: endpoint terpisah khusus klien mobile, perilaku cookie dashboard tidak berubah.

| Method | Path | Body | Respons |
|--------|------|------|---------|
| POST | `/auth/mobile/login` | `{ identifier, password, deviceName? }` | `{ accessToken, refreshToken, user }`, tanpa cookie |
| POST | `/auth/mobile/refresh` | `{ refreshToken }` | `{ accessToken, refreshToken }` (rotasi, deteksi reuse sama seperti sekarang) |
| POST | `/auth/mobile/logout` | `{ refreshToken }` | 204 |

Polanya sama dengan `/warga/auth/*` yang sudah ada.

---

## 6. Push ke HP pengurus

Proposal §8 meminta "Notifikasi kepada PIC". Push FCM saat ini hanya untuk warga (`WargaDevice`).

```prisma
model StaffDevice {
  token     String         @id
  userId    String         @db.Uuid
  sessionId String?        @db.Uuid   // dicabut saat sesi dicabut / logout
  platform  DevicePlatform
  createdAt DateTime       @default(now())
  updatedAt DateTime       @updatedAt
}
```

| Method | Path | Catatan |
|--------|------|---------|
| POST | `/me/devices` `{ token, platform }` | Upsert. Pola sama dengan `POST /warga/devices` |
| DELETE | `/me/devices` `{ token }` | Saat logout. Pola sama dengan `DELETE /warga/devices` |

Kejadian yang dikirim (data payload `{ type, refId }`; FE membuka layar sesuai `type`):

| `type` | Penerima | Prioritas |
|--------|----------|-----------|
| `EMERGENCY_NEW` | Petugas + pengurus dengan modul `emergencies` | **urgent** (channel suara keras Android) |
| `INCIDENT_NEW` / `INCIDENT_ASSIGNED` | Petugas / PIC | tinggi |
| `LETTER_WAITING` | Penanda tangan berikutnya | normal |
| `COMPLAINT_NEW` | Pengurus RT terkait | normal |
| `DEPOSIT_SUBMITTED` | Bendahara / Ketua RW | normal |
| `REGISTRATION_NEW` | Ketua / Sekretaris RT | normal |

Tambahkan juga kotak notifikasi pengurus (`GET /me/notifications`, `POST /me/notifications/read`) dengan bentuk yang sama seperti `/warga/notifications`.

---

## 7. Pengurus yang juga warga

Banyak pengurus RT juga kepala keluarga di RT-nya. Saat ini akun pengurus (`User`) dan akun warga (`WargaAccount`) terpisah total. Mobile sudah mendukung dua sesi sekaligus, tapi server tidak tahu keduanya orang yang sama.

Usulan minimal:

- `User.householdId String? @db.Uuid`, diisi Ketua RW di Akun Admin RT/RW (pilih KK).
- Server menolak pengurus memproses **pengajuannya sendiri**: surat, setoran, atau pengaduan dari KK yang sama dengan `householdId`. Error 403 `CONFLICT_OF_INTEREST` dengan pesan "Pengajuan dari keluarga Anda sendiri harus diproses pengurus lain."
- `GET /me` menambah `household: { id, headName, rt } | null` agar mobile bisa menawarkan "Masuk juga sebagai warga".

---

## 8. CCTV

Model `Camera` sudah ada di skema, tapi belum ada endpoint. Integrasi live bergantung pada perangkat RW (proposal §9: kamera, NVR, dan instalasi tidak termasuk).

Langkah yang tidak bergantung perangkat dan bisa dikerjakan sekarang:

| Method | Path | Siapa | Catatan |
|--------|------|-------|---------|
| GET | `/cameras?rtId` | Modul `cctv` | RT hanya kamera RT-nya + area RW (bila diizinkan). `rtspUrl` **tidak pernah** dikirim ke klien |
| POST / PATCH / DELETE | `/cameras[/:id]` | Ketua RW, TECH_ADMIN | `rtspUrl` dienkripsi (`rtspUrlEnc`) |
| GET | `/cameras/:id/stream` | Modul `cctv` | `{ hlsUrl, webrtcUrl?, expiresAt }`: URL bertanda tangan, berlaku ±60 detik, lewat gateway |
| GET | `/cameras/:id/snapshot` | Modul `cctv` | `image/jpeg`, tercatat di audit log |
| GET | `/cameras/status` | Modul `cctv` | `{ id, status, lastSeenAt }[]` untuk badge online/offline |

Gateway yang disarankan: MediaMTX (RTSP → HLS/WebRTC), dijalankan di server yang sama. Port RTSP tidak dibuka ke publik; akses hanya lewat token sementara dari API.

FE sudah menyiapkan halaman "CCTV belum terhubung" beserta langkah integrasinya. Setelah `/cameras` tersedia, halaman itu diganti grid kamera.

---

## 9. Preferensi notifikasi pengurus

Model `NotificationPref` sudah ada. Usulan:

- `GET /me/notification-prefs` → `[{ eventKey, channels: ("APP"|"WHATSAPP"|"EMAIL")[] }]`.
- `PUT /me/notification-prefs` dengan bentuk yang sama.

WhatsApp/Email baru berarti setelah ada penyedia (proposal §18: WhatsApp API berbayar tidak termasuk). Untuk saat ini cukup `APP` (push §6) on/off per kejadian. `EMERGENCY_NEW` tidak boleh dimatikan.

---

## 10. Sisa temuan audit sisi BE yang menghambat FE

| Audit | Masalah | Permintaan |
|-------|---------|------------|
| INF-02 / X-03 | CORS tanpa `Access-Control-Allow-Origin`; `Content-Disposition` tidak di-expose | Isi `CORS_ORIGINS` dengan origin PWA; `Access-Control-Expose-Headers: Content-Disposition` |
| E-18 | Akun dinonaktifkan → 401, bukan 403 `ACCOUNT_DISABLED` | Kirim 403 `ACCOUNT_DISABLED` agar aplikasi bisa menampilkan pesan yang benar |
| F-02 | Refresh 30 hari diperpanjang tiap dipakai, tanpa batas umur absolut | Umur absolut sesi (mis. 30 hari sejak login) |
| F-25 | 422 `details[].path` sudah ada | Tidak perlu perubahan. Dicatat agar `path` tetap memakai nama field body (bukan nama kolom DB) |
| — | Backup & monitoring belum terlihat oleh RW (proposal §12–13) | `GET /system/status` (§2), atau setidaknya `lastBackupAt` di `GET /settings/profile` |

## Yang dikerjakan FE setelah kontrak disepakati

1. Mock respons sesuai dokumen ini, agar layar bisa dibangun paralel.
2. Dashboard: menu **Kejadian** (daftar, detail, tugaskan PIC, tindak lanjut), akun Petugas, kategori pengumuman, jenis masukan, halaman status sistem untuk Technical Admin.
3. Mobile: lapor kejadian (warga), mode Petugas (antrean kejadian + darurat), push pengurus, login pengurus lewat `/auth/mobile/*`.
4. CCTV: grid kamera + pemutar HLS setelah §8 tersedia dan perangkat RW siap.
