# Dokumentasi API Aplikasi Warga

Kabar RW 08 · versi 1.7.1 · 19 Oktober 2026 — menambah alur **TTD dokumen PDF eksternal** (`EXTERNAL_PDF`, mis. form Disdukcapil): `POST/PUT /warga/letters/external`, unduh PDF sumber, field `kind` / `hasSourcePdf` / `sourceFileName` pada detail surat. Versi 1.7 (8 Okt 2026): tidak ada perubahan endpoint warga selain keuangan dashboard. Versi 1.6: fitur iuran warga dihapus; aplikasi untuk surat, pengaduan, pengumuman, dan notifikasi

Dokumen ini untuk pengembang aplikasi mobile warga. Semua contoh diambil dari respons server sungguhan (data uji).

## 1. Ketentuan umum

| Hal | Ketentuan |
|---|---|
| Base URL | http://localhost:4000/api/v1 (dashboard pengurus di root domain yang sama). Server uji lama http://localhost:4000 tidak dipakai lagi. |
| HTTP di Android | Tidak perlu cleartext; build debug hanya mengizinkan HTTP ke `localhost`/`10.0.2.2` untuk API lokal. |
| Format | JSON (UTF-8), kecuali unggahan (multipart/form-data) dan unduhan berkas |
| Autentikasi | Header Authorization: Bearer <accessToken> |
| Waktu | ISO 8601 UTC (mis. 2026-10-04T04:46:56.000Z) — tampilkan dalam WIB. Tanggal saja: YYYY-MM-DD |
| Bulan (periode) | YYYY-MM, mis. 2026-10 |
| Uang | Bilangan bulat rupiah tanpa desimal (mis. 50000 = Rp 50.000) |
| No. HP | Diterima 08…, 62…, atau +62…; disimpan & dikirim sebagai +62… |
| Bahasa pesan | Bahasa Indonesia — field message pada error siap ditampilkan ke pengguna |

## 2. Alur autentikasi

- Daftar (warga baru): ambil pilihan RT dari GET /warga/auth/rts → isi nama, NIK, No. HP, RT, password → POST /warga/auth/register → simpan token, langsung masuk dengan approval = PENDING.
- Selama PENDING: tampilkan status "menunggu persetujuan RT"; hanya profil, ganti password, lengkapi data KK & anggota, foto KTP, beranda, notifikasi, dan perangkat yang bisa dipakai. Fitur lain → 403 VERIFICATION_PENDING.
- Disetujui → notifikasi ACCOUNT, approval = APPROVED, semua fitur terbuka. Ditolak → sesi dicabut; login → 403 REGISTRATION_REJECTED dengan alasannya; warga boleh daftar ulang.
- Login berikutnya dengan No. HP atau NIK + password (field identifier).
- Bila akun dibuatkan pengurus (No. HP + password awal), warga wajib mengganti password saat login pertama (mustChangePassword).
- Login → simpan accessToken (berlaku 15 menit) dan refreshToken (berlaku 30 hari) di penyimpanan aman perangkat (Keychain / EncryptedSharedPreferences).
- Jika mustChangePassword = true: tampilkan layar ganti password. Sebelum diganti, hanya GET /warga/me dan PUT /warga/me/password yang bisa dipakai.
- Respons 401 → panggil POST /warga/auth/refresh satu kali, simpan token baru, ulangi permintaan. Jika refresh juga 401 → arahkan ke login.
- Refresh token bersifat sekali pakai (rotasi). Hindari dua refresh bersamaan — antrekan permintaan selama refresh berjalan.
- Setelah login: daftarkan token FCM (POST /warga/devices). Sebelum logout: DELETE /warga/devices lalu POST /warga/auth/logout.
- Lupa password: POST /warga/auth/forgot-password → tampilkan pesan dari server dan tombol hubungi pengurus RT. Pengurus memberikan password baru; saat login, warga wajib menggantinya.
- Akun yang dinonaktifkan / KK yang pindah: login ditolak 403 ACCOUNT_DISABLED. Reset password oleh pengurus mencabut semua sesi (401 pada permintaan berikutnya).

## 3. Format error

Semua error memakai bentuk yang sama:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "title: Judul minimal 5 karakter.",
  "details": [
    {
      "path": "title",
      "message": "Judul minimal 5 karakter."
    }
  ]
}
```

| HTTP | Kode | Arti |
|---|---|---|
| 400 | BAD_REQUEST | Format permintaan salah (mis. bukan JSON / bukan multipart) |
| 401 | UNAUTHORIZED | Belum login, token kedaluwarsa, atau sesi dicabut |
| 403 | PASSWORD_CHANGE_REQUIRED | Wajib ganti password awal dulu |
| 403 | VERIFICATION_PENDING | Pendaftaran belum disetujui pengurus RT |
| 403 | REGISTRATION_REJECTED | Pendaftaran ditolak pengurus RT (saat login; alasan di message) |
| 409 | REGISTRATION_NOT_ALLOWED | Daftar ditolak (NIK/HP bentrok, KK nonaktif, RT salah, dll.) — pesan generik anti-enumerasi; arahkan login / Lupa password / hubungi RT |
| 403 | ACCOUNT_DISABLED / FORBIDDEN | Akun nonaktif / tidak berizin |
| 404 | NOT_FOUND | Data tidak ada atau bukan milik keluarga ini |
| 409 | CONFLICT | Data sudah berubah (muat ulang lalu coba lagi) |
| 413 / 422 | FILE_TOO_LARGE | Berkas terlalu besar |
| 422 | VALIDATION_ERROR | Isian tidak valid; rincian per field di details |
| 422 | (kode khusus) | Aturan bisnis, mis. HOUSEHOLD_INCOMPLETE, RT_NOT_FOUND, NIK_RT_MISMATCH, TEMPLATE_UNAVAILABLE, INVALID_IMAGE, INVALID_ATTACHMENT, PROOF_REQUIRED, OLDEST_FIRST, PERIOD_NOT_PAYABLE, NOT_EDITABLE, NOT_PENDING |
| 429 | TOO_MANY_REQUESTS | Terlalu banyak percobaan — tunggu sebentar |
| 500 | INTERNAL_ERROR | Kesalahan server |

## 4. Unggahan & unduhan berkas

- Unggahan memakai multipart/form-data. Nama field: file (KTP) atau files (lampiran surat, foto pengaduan — boleh berulang). Isian teks lain dikirim sebagai field biasa.
- Gambar: JPG/PNG maks. 5 MB; jenis dicek dari isi berkas. Metadata (termasuk lokasi GPS) dihapus server.
- Unduhan (KTP, foto, bukti, dokumen surat) mengembalikan berkas biner, bukan JSON, dan tetap memerlukan header Authorization — gunakan HTTP client dengan header (bukan URL langsung di komponen gambar tanpa header).

## 5. Push notification

Server menyimpan setiap notifikasi di kotak notifikasi (GET /warga/notifications) dan mengirim push FCM ke perangkat yang sesinya masih aktif. Payload push:

```json
{
  "notification": {
    "title": "Surat selesai",
    "body": "Surat Pengantar sudah ditandatangani (No. 001/RW08/X/2026). Unduh suratnya di aplikasi."
  },
  "data": {
    "type": "LETTER",
    "refId": "<id surat>"
  }
}
```

| type | Kejadian | Buka layar |
|---|---|---|
| LETTER | Surat selesai / perlu diperbaiki / ditolak | Detail surat (refId) |
| COMPLAINT | Pengaduan diproses / selesai / ditolak | Detail pengaduan (refId) |
| ANNOUNCEMENT | Pengumuman baru untuk RT warga | Detail pengumuman (refId) |
| ACCOUNT | Pendaftaran disetujui pengurus RT / informasi akun | Beranda (muat ulang GET /warga/me) |

## 6. Daftar endpoint

| Metode | Endpoint | Keterangan | Akses |
|---|---|---|---|
| GET | /warga/auth/rts | Pilihan RT untuk daftar | Publik |
| POST | /warga/auth/register | Daftar (nama, NIK, No. HP, RT, password) | Publik |
| POST | /warga/auth/login | Login No. HP / NIK + password | Publik |
| POST | /warga/auth/refresh | Perpanjang token (rotasi) | Publik |
| POST | /warga/auth/logout | Logout (cabut sesi) | Publik |
| POST | /warga/auth/forgot-password | Lupa password → diteruskan ke pengurus RT | Publik |
| GET | /warga/me | Profil & data KK | Login* |
| PUT | /warga/me/password | Ganti password | Login* |
| GET | /warga/home | Ringkasan beranda | Login |
| GET | /warga/rt | Info RT/RW & kontak pengurus | Login |
| PATCH | /warga/household | Lengkapi data KK | Login |
| PUT | /warga/household/members | Anggota keluarga | Login |
| GET / PUT | /warga/household/ktp | Foto KTP | Login |
| GET | /warga/letter-templates | Jenis surat + isian | Login |
| GET / POST | /warga/letters | Surat saya / ajukan surat (template) | Login |
| POST | /warga/letters/external | Ajukan TTD atas PDF eksternal | Login |
| GET / PUT | /warga/letters/:id | Detail / perbaiki & ajukan ulang (template) | Login |
| PUT | /warga/letters/:id/external | Ajukan ulang PDF eksternal | Login |
| GET | /warga/letters/:id/source | Unduh PDF asli yang diunggah | Login |
| GET | /warga/letters/:id/document | Unduh surat / PDF bertanda tangan | Login |
| GET | /verify/:kode | Verifikasi surat (QR) | Publik |
| GET | /warga/complaints/categories | Kategori pengaduan | Login |
| GET / POST | /warga/complaints | Pengaduan saya / kirim | Login |
| GET | /warga/complaints/:id | Detail pengaduan | Login |
| GET | /warga/complaints/:id/photos/:photo | Foto pengaduan | Login |
| GET | /warga/announcements | Pengumuman | Login |
| GET | /warga/announcements/:id | Baca pengumuman | Login |
| GET | /warga/announcements/:id/image | Gambar pengumuman | Login |
| GET | /warga/notifications | Kotak notifikasi | Login |
| POST | /warga/notifications/read | Tandai dibaca | Login |
| POST / DELETE | /warga/devices | Daftar / hapus token FCM | Login |

* boleh dipanggil sebelum password awal diganti.

## 7. Rincian endpoint

### 7.1 Autentikasi & akun

#### Login (password awal)

POST /api/v1/warga/auth/login  ·  Akses: Publik

Login dengan identifier = No. HP (format 08…, 62…, atau +62…) atau NIK kepala keluarga (16 digit), dan password. Field lama phone tetap diterima. Jika mustChangePassword bernilai true, arahkan ke layar ganti password sebelum fitur lain.

**Request**

```json
{
  "identifier": "085799000081",
  "password": "WargaAwal1"
}
```

**Response 200**

```json
{
  "accessToken": "eyJhbGciOiJI…",
  "refreshToken": "PoSRbH546VL3…",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "mustChangePassword": true,
  "approval": "APPROVED"
}
```

#### Login gagal

POST /api/v1/warga/auth/login  ·  Akses: Publik

Contoh respons bila No. HP atau password salah. Pesan sengaja sama untuk nomor tidak terdaftar.

**Request**

```json
{
  "identifier": "085799000081",
  "password": "salah"
}
```

**Response 401**

```json
{
  "code": "UNAUTHORIZED",
  "message": "No. HP/NIK atau password salah."
}
```

#### Akses fitur sebelum ganti password awal

GET /api/v1/warga/home  ·  Akses: Login

Contoh: selama password awal belum diganti, semua endpoint selain GET /warga/me dan PUT /warga/me/password menolak dengan kode PASSWORD_CHANGE_REQUIRED.

**Response 403**

```json
{
  "code": "PASSWORD_CHANGE_REQUIRED",
  "message": "Silakan ganti password awal Anda terlebih dahulu."
}
```

#### Ganti password

PUT /api/v1/warga/me/password  ·  Akses: Login (boleh sebelum ganti password awal)

Password baru minimal 8 karakter, berisi huruf dan angka. Sesi lain dicabut; sesi saat ini tetap berlaku.

**Request**

```json
{
  "currentPassword": "WargaAwal1",
  "newPassword": "WargaBaru99"
}
```

**Response 204**

```text
<berkas null>
```

#### Perpanjang token

POST /api/v1/warga/auth/refresh  ·  Akses: Publik

Tukar refresh token dengan pasangan token baru. Refresh token lama langsung tidak berlaku (rotasi) — selalu simpan yang terbaru.

**Request**

```json
{
  "refreshToken": "oIKVhR4tgnTt…"
}
```

**Response 200**

```json
{
  "accessToken": "eyJhbGciOiJI…",
  "refreshToken": "x8dJ_GG-05EW…",
  "tokenType": "Bearer",
  "expiresIn": 900
}
```

#### Profil & data KK

GET /api/v1/warga/me  ·  Akses: Login (boleh sebelum ganti password awal)

Status akun dan data KK lengkap: anggota, tempat tinggal, kelengkapan data.

**Response 200**

```json
{
  "mustChangePassword": true,
  "approval": "APPROVED",
  "household": {
    "id": "28859110-71c2-4f8b-8b3b-93a450e50938",
    "rt": {
      "id": "4ddb0c88-35fc-4c63-ae58-2e1cf6c9b25d",
      "code": "RT 02"
    },
    "headName": "Rudi Hartono",
    "nikMasked": "3201••••••••0081",
    "phone": "+6285799000081",
    "houseNo": null,
    "street": null,
    "residenceStatus": null,
    "memberCount": 1,
    "status": "ACTIVE",
    "registeredVia": "STAFF",
    "completeness": {
      "complete": false,
      "missing": [
        {
          "key": "kkNumber",
          "label": "No. KK"
        },
        {
          "key": "houseNo",
          "label": "No. rumah"
        },
        {
          "key": "residenceStatus",
          "label": "Status tinggal"
        },
        "… (1 item lagi)"
      ]
    },
    "account": {
      "active": true,
      "mustChangePassword": true,
      "lastLoginAt": "2026-10-07T03:03:25.249Z",
      "createdAt": "2026-10-07T03:03:23.789Z",
      "approval": "APPROVED",
      "rejectReason": null,
      "reviewedAt": null
    },
    "createdAt": "2026-08-15T03:00:00.000Z",
    "kkNumberMasked": null,
    "headDob": null,
    "job": null,
    "hasKtp": false,
    "members": [],
    "rental": null,
    "movedAt": null,
    "moveNote": null,
    "updatedAt": "2026-10-07T03:03:23.894Z"
  }
}
```

#### Lupa password (nomor tidak terdaftar)

POST /api/v1/warga/auth/forgot-password  ·  Akses: Publik

Permintaan reset password diteruskan ke pengurus RT. Respons selalu sama (terdaftar atau tidak). Pengurus memberikan password baru; warga wajib menggantinya saat login.

**Request**

```json
{
  "phone": "089900001111"
}
```

**Response 202**

```json
{
  "message": "Jika nomor terdaftar, permintaan reset password sudah diteruskan ke pengurus RT Anda. Pengurus akan memberikan password baru — hubungi pengurus RT bila perlu."
}
```

#### Logout

POST /api/v1/warga/auth/logout  ·  Akses: Publik

Cabut sesi. Panggil DELETE /warga/devices lebih dulu agar perangkat berhenti menerima push.

**Request**

```json
{
  "refreshToken": "5YYJNTtxkA_F…"
}
```

**Response 204**

```text
<berkas null>
```

### 7.2 Daftar & persetujuan RT

#### Pilihan RT

GET /api/v1/warga/auth/rts  ·  Akses: Publik

Daftar RT untuk pilihan di formulir daftar. Kirim id RT yang dipilih sebagai rtId.

**Response 200**

```json
{
  "rw": {
    "name": "RW 08",
    "kelurahan": "Contoh",
    "kecamatan": "Contoh",
    "kota": "Contoh"
  },
  "data": [
    {
      "id": "3c4929f7-a5a9-4735-8755-edff7b5fc4cf",
      "code": "RT 01",
      "name": null
    },
    {
      "id": "4ddb0c88-35fc-4c63-ae58-2e1cf6c9b25d",
      "code": "RT 02",
      "name": null
    },
    {
      "id": "cb516a0d-5602-48a6-b983-79d4d00f4fa9",
      "code": "RT 03",
      "name": null
    },
    "… (5 item lagi)"
  ]
}
```

#### Daftar

POST /api/v1/warga/auth/register  ·  Akses: Publik

Daftar: headName (nama kepala keluarga), nik (16 digit, boleh dengan spasi), phone, rtId, password (min. 8, huruf + angka). Respons sama seperti login: simpan token dan langsung masuk. mustChangePassword = false; approval = PENDING sampai disetujui pengurus RT. Bila NIK sudah ada di data pengurus (tanpa akun), akun dihubungkan ke data itu (RT harus sama — NIK_RT_MISMATCH). Maks. 5 per jam per IP.

**Request**

```json
{
  "headName": "Sari Wulandari",
  "nik": "3201019900000082",
  "phone": "085799000082",
  "rtId": "4ddb0c88-35fc-4c63-ae58-2e1cf6c9b25d",
  "password": "WargaBaru55"
}
```

**Response 201**

```json
{
  "accessToken": "eyJhbGciOiJI…",
  "refreshToken": "fmhiWSttn7kP…",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "mustChangePassword": false,
  "approval": "PENDING"
}
```

#### Daftar gagal (NIK/HP bentrok atau data tidak bisa diklaim)

POST /api/v1/warga/auth/register  ·  Akses: Publik

Satu respons generik untuk semua gagal daftar agar NIK/HP terdaftar tidak bisa dienumerasi. Arahkan ke login / Lupa password / hubungi pengurus RT/RW.

**Response 409**

```json
{
  "code": "REGISTRATION_NOT_ALLOWED",
  "message": "Data ini tidak bisa dipakai untuk daftar baru. Jika Anda sudah punya akun, silakan masuk atau minta reset password ke pengurus RT. Jika merasa belum pernah daftar, hubungi pengurus RT/RW."
}
```

#### Profil saat menunggu persetujuan

GET /api/v1/warga/me  ·  Akses: Login

Selama approval = PENDING, tampilkan status "menunggu persetujuan RT" dan ajak warga melengkapi data di household.completeness.missing serta anggota keluarga.

**Response 200**

```json
{
  "mustChangePassword": false,
  "approval": "PENDING",
  "household": {
    "id": "9ebe28fa-1644-441b-9e63-a4eb103b22f2",
    "rt": {
      "id": "4ddb0c88-35fc-4c63-ae58-2e1cf6c9b25d",
      "code": "RT 02"
    },
    "headName": "Sari Wulandari",
    "nikMasked": "3201••••••••0082",
    "phone": "+6285799000082",
    "houseNo": null,
    "street": null,
    "residenceStatus": null,
    "memberCount": 1,
    "status": "ACTIVE",
    "registeredVia": "SELF",
    "completeness": {
      "complete": false,
      "missing": [
        {
          "key": "kkNumber",
          "label": "No. KK"
        },
        {
          "key": "houseNo",
          "label": "No. rumah"
        },
        {
          "key": "residenceStatus",
          "label": "Status tinggal"
        },
        "… (1 item lagi)"
      ]
    },
    "account": {
      "active": true,
      "mustChangePassword": false,
      "lastLoginAt": "2026-10-07T03:03:59.199Z",
      "createdAt": "2026-10-07T03:03:59.181Z",
      "approval": "PENDING",
      "rejectReason": null,
      "reviewedAt": null
    },
    "createdAt": "2026-10-07T03:03:59.179Z",
    "kkNumberMasked": null,
    "headDob": null,
    "job": null,
    "hasKtp": false,
    "members": [],
    "rental": null,
    "movedAt": null,
    "moveNote": null,
    "updatedAt": "2026-10-07T03:03:59.179Z"
  }
}
```

#### Beranda saat menunggu persetujuan

GET /api/v1/warga/home  ·  Akses: Login

Beranda selama menunggu: letters, complaints, dan announcements bernilai null — sembunyikan kartu tersebut.

**Response 200**

```json
{
  "registration": {
    "status": "PENDING"
  },
  "household": {
    "name": "Sari Wulandari",
    "rt": "RT 02",
    "houseNo": null,
    "complete": false,
    "missing": [
      {
        "key": "kkNumber",
        "label": "No. KK"
      },
      {
        "key": "houseNo",
        "label": "No. rumah"
      },
      {
        "key": "residenceStatus",
        "label": "Status tinggal"
      },
      "… (1 item lagi)"
    ]
  },
  "letters": null,
  "complaints": null,
  "announcements": null,
  "notifications": {
    "unread": 0
  }
}
```

#### Fitur terkunci sebelum disetujui

GET /api/v1/warga/letters  ·  Akses: Login

Surat, pengaduan, pengumuman, dan kontak RT menolak dengan VERIFICATION_PENDING sampai disetujui. Yang tetap bisa dipakai: profil, ganti password, lengkapi data KK, anggota keluarga, foto KTP, beranda, notifikasi, perangkat.

**Response 403**

```json
{
  "code": "VERIFICATION_PENDING",
  "message": "Pendaftaran Anda menunggu persetujuan pengurus RT. Lengkapi data keluarga sambil menunggu."
}
```

#### Notifikasi setelah disetujui

GET /api/v1/warga/notifications  ·  Akses: Login

Saat disetujui, warga menerima notifikasi bertipe ACCOUNT. Muat ulang GET /warga/me agar approval menjadi APPROVED lalu buka semua fitur.

**Response 200**

```json
{
  "data": [
    {
      "id": "92b46218-2cd7-42ce-a90c-653859e009a5",
      "type": "ACCOUNT",
      "title": "Pendaftaran disetujui",
      "body": "Akun Anda sudah disetujui pengurus RT 02. Semua fitur aplikasi kini bisa digunakan.",
      "refId": null,
      "read": false,
      "createdAt": "2026-10-07T03:04:01.145Z"
    }
  ],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 1,
    "unread": 1
  }
}
```

#### Login dengan NIK

POST /api/v1/warga/auth/login  ·  Akses: Publik

Login boleh memakai NIK sebagai pengganti No. HP (isi di field identifier). Aplikasi cukup menyediakan satu kolom "No. HP atau NIK".

**Request**

```json
{
  "identifier": "3201019900000082",
  "password": "WargaBaru55"
}
```

**Response 200**

```json
{
  "accessToken": "eyJhbGciOiJI…",
  "refreshToken": "4UtBDlCwROLA…",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "mustChangePassword": false,
  "approval": "APPROVED"
}
```

#### Login setelah pendaftaran ditolak

POST /api/v1/warga/auth/login  ·  Akses: Publik

Pendaftaran ditolak pengurus RT: login ditolak dengan alasan di message (alasan asli di details.reason). Warga boleh daftar ulang dengan data yang benar.

**Request**

```json
{
  "identifier": "085799000083",
  "password": "WargaBaru66"
}
```

**Response 403**

```json
{
  "code": "REGISTRATION_REJECTED",
  "message": "Pendaftaran Anda ditolak pengurus RT: Alamat tidak ditemukan di RT 02. Silakan daftar ulang dengan data yang benar atau hubungi pengurus RT.",
  "details": {
    "reason": "Alamat tidak ditemukan di RT 02."
  }
}
```

### 7.3 Beranda & kontak RT

#### Beranda (data belum lengkap)

GET /api/v1/warga/home  ·  Akses: Login

Ringkasan beranda dalam satu permintaan. household.missing berisi data yang wajib dilengkapi sebelum bisa mengajukan surat.

**Response 200**

```json
{
  "registration": {
    "status": "APPROVED"
  },
  "household": {
    "name": "Rudi Hartono",
    "rt": "RT 02",
    "houseNo": null,
    "complete": false,
    "missing": [
      {
        "key": "kkNumber",
        "label": "No. KK"
      },
      {
        "key": "houseNo",
        "label": "No. rumah"
      },
      {
        "key": "residenceStatus",
        "label": "Status tinggal"
      },
      "… (1 item lagi)"
    ]
  },
  "letters": {
    "inProgress": 0,
    "needFix": 0,
    "done": 0
  },
  "complaints": {
    "open": 0
  },
  "announcements": {
    "unread": 0
  },
  "notifications": {
    "unread": 0
  }
}
```

#### Beranda

GET /api/v1/warga/home  ·  Akses: Login

Contoh beranda setelah data lengkap dan ada aktivitas.

**Response 200**

```json
{
  "registration": {
    "status": "APPROVED"
  },
  "household": {
    "name": "Rudi Hartono",
    "rt": "RT 02",
    "houseNo": "C-8",
    "complete": true,
    "missing": []
  },
  "letters": {
    "inProgress": 0,
    "needFix": 0,
    "done": 1
  },
  "complaints": {
    "open": 0
  },
  "announcements": {
    "unread": 0
  },
  "notifications": {
    "unread": 0
  }
}
```

#### Info RT & kontak pengurus

GET /api/v1/warga/rt  ·  Akses: Login

Info RT/RW dan kontak pengurus RT yang aktif (untuk tombol "Hubungi pengurus"; whatsappUrl siap dibuka).

**Response 200**

```json
{
  "rt": {
    "code": "RT 02",
    "name": null
  },
  "rw": {
    "name": "RW 08",
    "kelurahan": "Contoh",
    "kecamatan": "Contoh",
    "kota": "Contoh",
    "address": "Balai Warga RW 08",
    "phone": null,
    "email": null
  },
  "officers": [
    {
      "position": "KETUA",
      "label": "Ketua RT",
      "name": "Uji Ketua Dua",
      "phone": "+6281299992222",
      "whatsappUrl": "https://wa.me/6281299992222"
    }
  ]
}
```

### 7.4 Data keluarga

#### Lengkapi data KK

PATCH /api/v1/warga/household  ·  Akses: Login

Lengkapi data KK. Semua isian opsional (kirim yang berubah saja): kkNumber (16 digit), headDob, job, houseNo, street, residenceStatus (OWNED/RENTED), rental (wajib bila RENTED: ownerName, ownerPhone?, startDate?, endDate). NIK, nama, dan No. HP hanya bisa diubah pengurus.

**Request**

```json
{
  "kkNumber": "3201019900000088",
  "headDob": "1985-04-12",
  "job": "Wiraswasta",
  "houseNo": "C-8",
  "street": "Jl. Mawar",
  "residenceStatus": "OWNED"
}
```

**Response 200**

```json
{
  "id": "28859110-71c2-4f8b-8b3b-93a450e50938",
  "rt": {
    "id": "4ddb0c88-35fc-4c63-ae58-2e1cf6c9b25d",
    "code": "RT 02"
  },
  "headName": "Rudi Hartono",
  "nikMasked": "3201••••••••0081",
  "phone": "+6285799000081",
  "houseNo": "C-8",
  "street": "Jl. Mawar",
  "residenceStatus": "OWNED",
  "memberCount": 1,
  "status": "ACTIVE",
  "registeredVia": "STAFF",
  "completeness": {
    "complete": false,
    "missing": [
      {
        "key": "ktp",
        "label": "Foto KTP kepala keluarga"
      }
    ]
  },
  "account": {
    "active": true,
    "mustChangePassword": false,
    "lastLoginAt": "2026-10-07T03:03:26.943Z",
    "createdAt": "2026-10-07T03:03:23.789Z",
    "approval": "APPROVED",
    "rejectReason": null,
    "reviewedAt": null
  },
  "createdAt": "2026-08-15T03:00:00.000Z",
  "kkNumberMasked": "3201••••••••0088",
  "headDob": "1985-04-12",
  "job": "Wiraswasta",
  "hasKtp": false,
  "members": [],
  "rental": null,
  "movedAt": null,
  "moveNote": null,
  "updatedAt": "2026-10-07T03:03:28.486Z"
}
```

#### Anggota keluarga

PUT /api/v1/warga/household/members  ·  Akses: Login

Daftar anggota keluarga lengkap (menggantikan daftar lama), tanpa NIK dan tanpa tanggal lahir (dob opsional), maks. 30. Urutan array = urutan tampil; anak diberi childNo (anak ke-1, ke-2, …) sesuai urutannya. relation: SPOUSE, CHILD, PARENT, IN_LAW, SIBLING, GRANDCHILD, NEPHEW, RELATIVE, OTHER.

**Request**

```json
{
  "members": [
    {
      "name": "Sinta Hartono",
      "relation": "SPOUSE"
    },
    {
      "name": "Bima Hartono",
      "relation": "CHILD"
    },
    {
      "name": "Siti Aminah",
      "relation": "PARENT"
    },
    "… (1 item lagi)"
  ]
}
```

**Response 200**

```json
{
  "id": "28859110-71c2-4f8b-8b3b-93a450e50938",
  "rt": {
    "id": "4ddb0c88-35fc-4c63-ae58-2e1cf6c9b25d",
    "code": "RT 02"
  },
  "headName": "Rudi Hartono",
  "nikMasked": "3201••••••••0081",
  "phone": "+6285799000081",
  "houseNo": "C-8",
  "street": "Jl. Mawar",
  "residenceStatus": "OWNED",
  "memberCount": 5,
  "status": "ACTIVE",
  "registeredVia": "STAFF",
  "completeness": {
    "complete": false,
    "missing": [
      {
        "key": "ktp",
        "label": "Foto KTP kepala keluarga"
      }
    ]
  },
  "account": {
    "active": true,
    "mustChangePassword": false,
    "lastLoginAt": "2026-10-07T03:03:26.943Z",
    "createdAt": "2026-10-07T03:03:23.789Z",
    "approval": "APPROVED",
    "rejectReason": null,
    "reviewedAt": null
  },
  "createdAt": "2026-08-15T03:00:00.000Z",
  "kkNumberMasked": "3201••••••••0088",
  "headDob": "1985-04-12",
  "job": "Wiraswasta",
  "hasKtp": false,
  "members": [
    {
      "id": "d79f13aa-994f-4650-b1f3-868552a7c5ac",
      "name": "Sinta Hartono",
      "relation": "SPOUSE",
      "dob": null,
      "childNo": null
    },
    {
      "id": "f1e5181f-f4af-49e2-860b-f196e75f26c1",
      "name": "Bima Hartono",
      "relation": "CHILD",
      "dob": null,
      "childNo": 1
    },
    {
      "id": "6411ccd2-42d3-4ca5-b401-074dcb4f8bef",
      "name": "Siti Aminah",
      "relation": "PARENT",
      "dob": null,
      "childNo": null
    },
    "… (1 item lagi)"
  ],
  "rental": null,
  "movedAt": null,
  "moveNote": null,
  "updatedAt": "2026-10-07T03:03:28.486Z"
}
```

#### Unggah foto KTP

PUT /api/v1/warga/household/ktp  ·  Akses: Login

Unggah foto KTP kepala keluarga (multipart, field file, JPG/PNG maks. 5 MB). Metadata lokasi foto dihapus otomatis.

**Request**

```text
multipart: file = foto KTP (JPG/PNG, maks. 5 MB)
```

**Response 200**

```json
{
  "id": "28859110-71c2-4f8b-8b3b-93a450e50938",
  "rt": {
    "id": "4ddb0c88-35fc-4c63-ae58-2e1cf6c9b25d",
    "code": "RT 02"
  },
  "headName": "Rudi Hartono",
  "nikMasked": "3201••••••••0081",
  "phone": "+6285799000081",
  "houseNo": "C-8",
  "street": "Jl. Mawar",
  "residenceStatus": "OWNED",
  "memberCount": 5,
  "status": "ACTIVE",
  "registeredVia": "STAFF",
  "completeness": {
    "complete": true,
    "missing": []
  },
  "account": {
    "active": true,
    "mustChangePassword": false,
    "lastLoginAt": "2026-10-07T03:03:26.943Z",
    "createdAt": "2026-10-07T03:03:23.789Z",
    "approval": "APPROVED",
    "rejectReason": null,
    "reviewedAt": null
  },
  "createdAt": "2026-08-15T03:00:00.000Z",
  "kkNumberMasked": "3201••••••••0088",
  "headDob": "1985-04-12",
  "job": "Wiraswasta",
  "hasKtp": true,
  "members": [
    {
      "id": "d79f13aa-994f-4650-b1f3-868552a7c5ac",
      "name": "Sinta Hartono",
      "relation": "SPOUSE",
      "dob": null,
      "childNo": null
    },
    {
      "id": "f1e5181f-f4af-49e2-860b-f196e75f26c1",
      "name": "Bima Hartono",
      "relation": "CHILD",
      "dob": null,
      "childNo": 1
    },
    {
      "id": "6411ccd2-42d3-4ca5-b401-074dcb4f8bef",
      "name": "Siti Aminah",
      "relation": "PARENT",
      "dob": null,
      "childNo": null
    },
    "… (1 item lagi)"
  ],
  "rental": null,
  "movedAt": null,
  "moveNote": null,
  "updatedAt": "2026-10-07T03:03:29.494Z"
}
```

#### Lihat foto KTP

GET /api/v1/warga/household/ktp  ·  Akses: Login

Foto KTP tersimpan (berkas gambar, bukan JSON). Kirim header Authorization.

**Response 200**

```text
<berkas image/png>
```

### 7.5 Surat

#### Jenis surat

GET /api/v1/warga/letter-templates  ·  Akses: Login

Jenis surat yang bisa diajukan beserta fields (isian yang harus diisi warga: key, label, type text/textarea/date/number, required, maxLength).

**Response 200**

```json
{
  "data": [
    {
      "id": "fee33455-8ded-4357-9f73-a318dfc668b3",
      "name": "Surat Pengantar (uji)",
      "description": null,
      "flow": "RT_ONLY",
      "fields": [
        {
          "key": "keperluan",
          "type": "textarea",
          "label": "Keperluan",
          "required": true,
          "maxLength": 300
        }
      ]
    },
    {
      "id": "58e3c9bc-fa73-4fbc-8b9f-e2f8ba927eea",
      "name": "tes",
      "description": null,
      "flow": "RT_RW",
      "fields": [
        {
          "key": "keperluan",
          "type": "text",
          "label": "Keperluan",
          "required": true,
          "maxLength": 500
        }
      ]
    }
  ]
}
```

#### Ajukan surat

POST /api/v1/warga/letters  ·  Akses: Login

Ajukan surat (multipart): templateId, data (JSON isian, kunci = fields[].key), files lampiran opsional maks. 3 (JPG/PNG/PDF ≤ 5 MB). Data KK wajib lengkap (kode HOUSEHOLD_INCOMPLETE bila belum).

**Request**

```json
{
  "templateId": "fee33455-8ded-4357-9f73-a318dfc668b3",
  "data": "{\"keperluan\":\"Mengurus SKCK\"}",
  "files": "(opsional) maks. 3 berkas JPG/PNG/PDF ≤ 5 MB"
}
```

**Response 201**

```json
{
  "id": "e22541df-7687-4f58-bbb3-652958fd345f",
  "code": "SRT-000001",
  "template": {
    "id": "fee33455-8ded-4357-9f73-a318dfc668b3",
    "name": "Surat Pengantar (uji)"
  },
  "status": "WAIT_RT",
  "statusLabel": "Menunggu TTD RT",
  "number": null,
  "note": null,
  "fields": [
    {
      "key": "keperluan",
      "type": "textarea",
      "label": "Keperluan",
      "required": true,
      "maxLength": 300,
      "value": "Mengurus SKCK"
    }
  ],
  "attachments": [],
  "canEdit": false,
  "hasDocument": false,
  "events": [],
  "createdAt": "2026-10-07T03:03:31.401Z",
  "finalizedAt": null
}
```

#### Daftar surat saya

GET /api/v1/warga/letters  ·  Akses: Login

Daftar surat keluarga ini, terbaru di atas.

**Response 200**

```json
{
  "data": [
    {
      "id": "e22541df-7687-4f58-bbb3-652958fd345f",
      "code": "SRT-000001",
      "template": {
        "id": "fee33455-8ded-4357-9f73-a318dfc668b3",
        "name": "Surat Pengantar (uji)"
      },
      "status": "SIGNED",
      "statusLabel": "Selesai",
      "number": "001/RW08/X/2026",
      "note": null,
      "fields": [
        {
          "key": "keperluan",
          "type": "textarea",
          "label": "Keperluan",
          "required": true,
          "maxLength": 300,
          "value": "Mengurus SKCK di Polsek Contoh"
        }
      ],
      "attachments": [],
      "canEdit": false,
      "hasDocument": true,
      "events": [
        {
          "action": "SUBMIT",
          "note": null,
          "at": "2026-10-07T03:03:31.421Z"
        },
        {
          "action": "REVISE",
          "note": "Tuliskan keperluan lebih lengkap (instansi tujuan).",
          "at": "2026-10-07T03:03:35.261Z"
        },
        {
          "action": "RESUBMIT",
          "note": null,
          "at": "2026-10-07T03:03:36.986Z"
        },
        "… (1 item lagi)"
      ],
      "createdAt": "2026-10-07T03:03:31.401Z",
      "finalizedAt": "2026-10-07T03:03:38.825Z"
    }
  ]
}
```

#### Detail surat (perlu diperbaiki)

GET /api/v1/warga/letters/:id  ·  Akses: Login

Detail surat. Bila canEdit = true (status REVISION_CITIZEN), tampilkan note dari pengurus dan izinkan perbaikan.

**Response 200**

```json
{
  "id": "e22541df-7687-4f58-bbb3-652958fd345f",
  "code": "SRT-000001",
  "template": {
    "id": "fee33455-8ded-4357-9f73-a318dfc668b3",
    "name": "Surat Pengantar (uji)"
  },
  "status": "REVISION_CITIZEN",
  "statusLabel": "Perlu diperbaiki",
  "number": null,
  "note": "Tuliskan keperluan lebih lengkap (instansi tujuan).",
  "fields": [
    {
      "key": "keperluan",
      "type": "textarea",
      "label": "Keperluan",
      "required": true,
      "maxLength": 300,
      "value": "Mengurus SKCK"
    }
  ],
  "attachments": [],
  "canEdit": true,
  "hasDocument": false,
  "events": [
    {
      "action": "SUBMIT",
      "note": null,
      "at": "2026-10-07T03:03:31.421Z"
    },
    {
      "action": "REVISE",
      "note": "Tuliskan keperluan lebih lengkap (instansi tujuan).",
      "at": "2026-10-07T03:03:35.261Z"
    }
  ],
  "createdAt": "2026-10-07T03:03:31.401Z",
  "finalizedAt": null
}
```

#### Perbaiki & ajukan ulang

PUT /api/v1/warga/letters/:id  ·  Akses: Login

Perbaiki & ajukan ulang (multipart): data wajib (isian lengkap), files opsional — bila dikirim, menggantikan semua lampiran lama.

**Request**

```json
{
  "data": "{\"keperluan\":\"Mengurus SKCK di Polsek Contoh\"}"
}
```

**Response 200**

```json
{
  "id": "e22541df-7687-4f58-bbb3-652958fd345f",
  "code": "SRT-000001",
  "template": {
    "id": "fee33455-8ded-4357-9f73-a318dfc668b3",
    "name": "Surat Pengantar (uji)"
  },
  "status": "WAIT_RT",
  "statusLabel": "Menunggu TTD RT",
  "number": null,
  "note": null,
  "fields": [
    {
      "key": "keperluan",
      "type": "textarea",
      "label": "Keperluan",
      "required": true,
      "maxLength": 300,
      "value": "Mengurus SKCK di Polsek Contoh"
    }
  ],
  "attachments": [],
  "canEdit": false,
  "hasDocument": false,
  "events": [
    {
      "action": "SUBMIT",
      "note": null,
      "at": "2026-10-07T03:03:31.421Z"
    },
    {
      "action": "REVISE",
      "note": "Tuliskan keperluan lebih lengkap (instansi tujuan).",
      "at": "2026-10-07T03:03:35.261Z"
    },
    {
      "action": "RESUBMIT",
      "note": null,
      "at": "2026-10-07T03:03:36.986Z"
    }
  ],
  "createdAt": "2026-10-07T03:03:31.401Z",
  "finalizedAt": null
}
```

#### Ajukan TTD dokumen PDF eksternal (Disdukcapil)

POST /api/v1/warga/letters/external  ·  Akses: Login

Multipart: `flow` (`RT_RW` | `RT_ONLY` | `RW_ONLY`), `file` (PDF ≤ 10 MB, ≤ 20 halaman, **bukan** terenkripsi), `note?` (opsional, maks. 500). KK harus lengkap (`HOUSEHOLD_INCOMPLETE`). Rate limit 10/jam per KK.

**Response 201** — objek surat sama seperti detail; `kind` / `template.source` = `EXTERNAL_PDF`, `hasSourcePdf` = true, `sourceFileName` dari nama berkas.

PUT /api/v1/warga/letters/:id/external  ·  Akses: Login

Ajukan ulang saat `canEdit` (status revisi). Multipart: `file?` (ganti PDF), `note?`, `version` (optimistic lock).

GET /api/v1/warga/letters/:id/source  ·  Akses: Login

Unduh PDF asli yang diunggah warga (bukan hasil TTD).

#### Unduh surat

GET /api/v1/warga/letters/:id/document  ·  Akses: Login

Unduh surat jadi (PDF, atau .docx bila server belum memasang LibreOffice) saat hasDocument = true. Untuk `EXTERNAL_PDF`, ini adalah PDF sumber + TTD/cap/QR.

**Response 200**

```text
<berkas application/vnd.openxmlformats-officedocument.wordprocessingml.document>
```

#### Verifikasi surat (QR, publik)

GET /api/v1/verify/:kode  ·  Akses: Publik

Verifikasi keaslian surat dari QR di dokumen. Tidak menampilkan data pribadi (nama disamarkan).

**Response 200**

```json
{
  "valid": true,
  "number": "001/RW08/X/2026",
  "type": "Surat Pengantar (uji)",
  "applicant": "R**i H*****o",
  "issuer": "RW 08 · RT 02",
  "issuedAt": "2026-10-07T03:03:38.825Z"
}
```

### 7.6 Pengaduan

#### Kategori pengaduan

GET /api/v1/warga/complaints/categories  ·  Akses: Login

Pilihan kategori pengaduan.

**Response 200**

```json
{
  "data": [
    {
      "value": "FACILITY",
      "label": "Fasilitas umum"
    },
    {
      "value": "CLEANLINESS",
      "label": "Kebersihan"
    },
    {
      "value": "DRAINAGE",
      "label": "Drainase"
    },
    "… (3 item lagi)"
  ]
}
```

#### Kirim pengaduan

POST /api/v1/warga/complaints  ·  Akses: Login

Kirim pengaduan (multipart): category, title (5–120), description (10–2000), location opsional, files foto opsional maks. 3. Maks. 10 pengaduan per jam.

**Request**

```json
{
  "category": "FACILITY",
  "title": "Lampu jalan mati di Jl. Mawar",
  "description": "Dua lampu jalan padam sejak kemarin malam.",
  "location": "Depan rumah C-8",
  "files": "(opsional) maks. 3 foto JPG/PNG ≤ 5 MB"
}
```

**Response 201**

```json
{
  "id": "eeaf0132-59d4-467e-b950-3e25ffcf11ac",
  "code": "PGD-0001",
  "category": "FACILITY",
  "categoryLabel": "Fasilitas umum",
  "title": "Lampu jalan mati di Jl. Mawar",
  "description": "Dua lampu jalan padam sejak kemarin malam.",
  "location": "Depan rumah C-8",
  "status": "NEW",
  "statusLabel": "Terkirim",
  "photos": [
    "63b7cd37-ee97-4efb-8cb5-0fe36276caac"
  ],
  "events": [
    {
      "action": "SUBMIT",
      "note": null,
      "photos": [],
      "at": "2026-10-07T03:03:43.966Z"
    }
  ],
  "createdAt": "2026-10-07T03:03:43.962Z",
  "closedAt": null
}
```

#### Daftar pengaduan saya

GET /api/v1/warga/complaints  ·  Akses: Login

Daftar pengaduan keluarga ini.

**Response 200**

```json
{
  "data": [
    {
      "id": "eeaf0132-59d4-467e-b950-3e25ffcf11ac",
      "code": "PGD-0001",
      "category": "FACILITY",
      "categoryLabel": "Fasilitas umum",
      "title": "Lampu jalan mati di Jl. Mawar",
      "description": "Dua lampu jalan padam sejak kemarin malam.",
      "location": "Depan rumah C-8",
      "status": "DONE",
      "statusLabel": "Selesai",
      "photos": [
        "63b7cd37-ee97-4efb-8cb5-0fe36276caac"
      ],
      "events": [
        {
          "action": "SUBMIT",
          "note": null,
          "photos": [],
          "at": "2026-10-07T03:03:43.966Z"
        },
        {
          "action": "PROCESS",
          "note": "Sudah dilaporkan ke petugas.",
          "photos": [],
          "at": "2026-10-07T03:03:46.453Z"
        },
        {
          "action": "RESOLVE",
          "note": "Lampu sudah diganti.",
          "photos": [],
          "at": "2026-10-07T03:03:47.665Z"
        }
      ],
      "createdAt": "2026-10-07T03:03:43.962Z",
      "closedAt": "2026-10-07T03:03:47.661Z"
    }
  ]
}
```

#### Detail pengaduan

GET /api/v1/warga/complaints/:id  ·  Akses: Login

Detail & riwayat tanggapan. Foto: GET /warga/complaints/:id/photos/:photo (berkas gambar).

**Response 200**

```json
{
  "id": "eeaf0132-59d4-467e-b950-3e25ffcf11ac",
  "code": "PGD-0001",
  "category": "FACILITY",
  "categoryLabel": "Fasilitas umum",
  "title": "Lampu jalan mati di Jl. Mawar",
  "description": "Dua lampu jalan padam sejak kemarin malam.",
  "location": "Depan rumah C-8",
  "status": "DONE",
  "statusLabel": "Selesai",
  "photos": [
    "63b7cd37-ee97-4efb-8cb5-0fe36276caac"
  ],
  "events": [
    {
      "action": "SUBMIT",
      "note": null,
      "photos": [],
      "at": "2026-10-07T03:03:43.966Z"
    },
    {
      "action": "PROCESS",
      "note": "Sudah dilaporkan ke petugas.",
      "photos": [],
      "at": "2026-10-07T03:03:46.453Z"
    },
    {
      "action": "RESOLVE",
      "note": "Lampu sudah diganti.",
      "photos": [],
      "at": "2026-10-07T03:03:47.665Z"
    }
  ],
  "createdAt": "2026-10-07T03:03:43.962Z",
  "closedAt": "2026-10-07T03:03:47.661Z"
}
```

### 7.7 Pengumuman

#### Daftar pengumuman

GET /api/v1/warga/announcements  ·  Akses: Login

Pengumuman untuk RT keluarga ini; meta.unread = belum dibaca. Gambar: GET /warga/announcements/:id/image.

**Response 200**

```json
{
  "data": [
    {
      "id": "08568e9d-bb3b-44b7-9cff-7755f5198e26",
      "title": "Kerja bakti Minggu pagi",
      "body": "Kumpul di pos ronda pukul 07.00. Bawa alat kebersihan masing-masing.",
      "from": "RT 02",
      "hasImage": false,
      "publishedAt": "2026-10-07T03:03:49.670Z",
      "editedAt": null,
      "read": false
    }
  ],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 1,
    "unread": 1
  }
}
```

#### Baca pengumuman

GET /api/v1/warga/announcements/:id  ·  Akses: Login

Detail pengumuman; sekaligus ditandai sudah dibaca.

**Response 200**

```json
{
  "id": "08568e9d-bb3b-44b7-9cff-7755f5198e26",
  "title": "Kerja bakti Minggu pagi",
  "body": "Kumpul di pos ronda pukul 07.00. Bawa alat kebersihan masing-masing.",
  "from": "RT 02",
  "hasImage": false,
  "publishedAt": "2026-10-07T03:03:49.670Z",
  "editedAt": null,
  "read": true
}
```

### 7.8 Notifikasi & perangkat

#### Daftarkan perangkat (FCM)

POST /api/v1/warga/devices  ·  Akses: Login

Daftarkan token FCM setelah login dan setiap kali token berganti (onTokenRefresh). Perangkat terikat ke sesi login. pushEnabled = false berarti server belum dikonfigurasi Firebase (notifikasi tetap masuk ke kotak notifikasi).

**Request**

```json
{
  "token": "fcm-uji-xxxxxxxx…",
  "platform": "ANDROID"
}
```

**Response 200**

```json
{
  "registered": true,
  "pushEnabled": false
}
```

#### Kotak notifikasi

GET /api/v1/warga/notifications  ·  Akses: Login

Kotak notifikasi (terbaru di atas); meta.unread untuk badge. Buka layar sesuai type dan refId.

**Response 200**

```json
{
  "data": [
    {
      "id": "00a670bd-d630-4b97-a537-84bb5fb88da0",
      "type": "ANNOUNCEMENT",
      "title": "Pengumuman RT 02",
      "body": "Kerja bakti Minggu pagi",
      "refId": "08568e9d-bb3b-44b7-9cff-7755f5198e26",
      "read": false,
      "createdAt": "2026-10-07T03:03:49.705Z"
    },
    {
      "id": "c459e79f-5349-4bd5-b9a1-0782b92bb84b",
      "type": "COMPLAINT",
      "title": "Pengaduan selesai",
      "body": "Lampu jalan mati di Jl. Mawar — Lampu sudah diganti.",
      "refId": "eeaf0132-59d4-467e-b950-3e25ffcf11ac",
      "read": false,
      "createdAt": "2026-10-07T03:03:47.684Z"
    },
    {
      "id": "795bcad4-2c9f-4416-be5f-e6f85a3f3dec",
      "type": "COMPLAINT",
      "title": "Pengaduan sedang diproses",
      "body": "Lampu jalan mati di Jl. Mawar — Sudah dilaporkan ke petugas.",
      "refId": "eeaf0132-59d4-467e-b950-3e25ffcf11ac",
      "read": false,
      "createdAt": "2026-10-07T03:03:46.465Z"
    },
    "… (2 item lagi)"
  ],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 5,
    "unread": 5
  }
}
```

#### Tandai dibaca

POST /api/v1/warga/notifications/read  ·  Akses: Login

Tandai dibaca: ids tertentu, atau kirim {} untuk menandai semua.

**Request**

```json
{
  "ids": [
    "00a670bd-d630-4b97-a537-84bb5fb88da0"
  ]
}
```

**Response 200**

```json
{
  "updated": 1,
  "unread": 4
}
```

#### Hapus perangkat

DELETE /api/v1/warga/devices  ·  Akses: Login

Hapus token perangkat (sebelum logout / saat notifikasi dimatikan).

**Request**

```json
{
  "token": "fcm-uji-xxxxxxxx…"
}
```

**Response 204**

```text
<berkas null>
```

## 8. Nilai status

| Objek | Nilai |
|---|---|
| Surat (status) | WAIT_RT (menunggu TTD RT), WAIT_RW (menunggu TTD RW), REVISION_CITIZEN (perlu diperbaiki warga), SIGNED (selesai), REJECTED (ditolak) — label siap tampil di statusLabel |
| Pengaduan (status) | NEW, IN_PROGRESS, DONE, REJECTED — label di statusLabel |
| Kategori pengaduan | FACILITY, CLEANLINESS, DRAINAGE, SECURITY, ORDER, OTHER |
| Pendaftaran (approval) | PENDING (menunggu persetujuan RT), APPROVED (disetujui) |
| Status tinggal | OWNED (milik sendiri), RENTED (kontrak) |
| Platform perangkat | ANDROID, IOS, WEB |

## 9. Batasan

| Aksi | Batas |
|---|---|
| Login gagal | Dibatasi per IP + No. HP/NIK (429 bila berlebihan) |
| Daftar | 5 per jam per IP |
| Lupa password | 5 per jam per IP; 3 per hari per nomor |
| Kirim pengaduan | 10 per jam per akun |
| Lampiran / foto | Maks. 3 berkas × 5 MB per kiriman |
