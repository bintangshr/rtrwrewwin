# Rewwin RW 08 — Aplikasi Warga (Android + PWA)

Aplikasi Flutter untuk **warga** RW 08 dan **mode pengurus** (surat, pengaduan, darurat, notifikasi): daftar akun, data KK, pengajuan surat, pengaduan, pengumuman, dan notifikasi. Iuran warga tidak ada di aplikasi sejak API v1.6; keuangan RT/RW lengkap hanya di dashboard. Satu codebase untuk Android APK dan Web/PWA.

Mode pengurus memakai `/auth/mobile/login|refresh|logout` (token di body; jalan di Android dan PWA), push `/me/devices`, dan kotak notifikasi `/me/notifications`. Dashboard web tetap di [`dashboard/`](../dashboard/); API di [`api/`](../api/).

- Kontrak API: [`docs/architecture/api-warga-v1.7.md`](../docs/architecture/api-warga-v1.7.md) — satu-satunya acuan endpoint warga.
- Laporan QA & temuan untuk BE: [`docs/qa/qa-report-2026-10.md`](../docs/qa/qa-report-2026-10.md)
- Audit QA menyeluruh (FE, API, dashboard, environment): [`docs/qa/qa-audit-menyeluruh-2026-10-09.md`](../docs/qa/qa-audit-menyeluruh-2026-10-09.md)
- Desain: [`DESIGN.md`](DESIGN.md)

## Menjalankan

```bash
cd mobile
flutter pub get
flutter analyze
flutter test

# Server (default)
flutter run

# API lokal dari emulator Android
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1

```

| `--dart-define` | Default | Fungsi |
|---|---|---|
| `API_BASE_URL` | `http://localhost:4000/api/v1` | Base URL API warga |

Cleartext (HTTP) hanya diizinkan di build debug untuk `localhost` dan `10.0.2.2`
(`android/app/src/debug/res/xml/network_security_config.xml`); build release menolak `API_BASE_URL`
yang bukan HTTPS. Selama base URL HTTP, layar masuk menampilkan peringatan.

## Build

```bash
flutter build apk --release --dart-define=API_BASE_URL=...
flutter build web --release --dart-define=API_BASE_URL=...
```

CI menjalankan `flutter analyze`, `flutter test`, build Web, `npm run typecheck`,
dan `npm run build` untuk API. Audit dependency API berjalan sebagai job security
dan saat ini masih menemukan vulnerability transitive yang perlu upgrade terencana.

Release Android ditandatangani dengan keystore dari `android/key.properties` (tidak di-commit):

```properties
storeFile=/path/ke/rewwin-upload.jks
storePassword=...
keyAlias=rewwin
keyPassword=...
```

Tanpa `key.properties`, build release gagal.

Keystore produksi (alias `rewwin`, sertifikat SHA-256
`9C:1B:7D:97:60:48:AB:2A:43:AD:95:08:CF:8F:34:19:46:A4:E7:86:7D:25:61:7D:A4:A6:DE:26:89:EC:EF:DA`)
disimpan di luar repo oleh pemegang rilis. Setiap versi baru wajib ditandatangani kunci yang sama;
dengan kunci lain, APK tidak bisa dipasang sebagai update. Sebelum rilis, naikkan `version` di
`pubspec.yaml` (angka setelah `+` wajib bertambah), lalu periksa tanda tangan:

```bash
apksigner verify --print-certs build/app/outputs/flutter-apk/app-release.apk
```

PWA perlu origin-nya didaftarkan di `CORS_ORIGINS` server API.

## Alur utama

| Modul | Endpoint |
|---|---|
| Masuk No. HP/NIK, daftar + pilih RT, lupa password, wajib ganti password awal | `/warga/auth/*` |
| Status menunggu persetujuan / ditolak | `/warga/me`, kode `VERIFICATION_PENDING`, `REGISTRATION_REJECTED` |
| Beranda + kelengkapan data | `/warga/home` |
| Data KK, anggota keluarga, foto KTP, kontak RT | `/warga/household*`, `/warga/rt` |
| Surat: template dinamis, revisi, unduh dokumen | `/warga/letter-templates`, `/warga/letters*` |
| Pengaduan + foto | `/warga/complaints*` |
| Tombol darurat (kirim, riwayat se-RW, batalkan) + banner peringatan aktif di beranda | `/warga/emergencies*` |
| Pengumuman + gambar | `/warga/announcements*` |
| Notifikasi (kotak masuk + deep link) | `/warga/notifications*` |

Push notification (FCM, proyek Firebase `firebase-project-sendiri`) aktif di Android lewat
`android/app/google-services.json` dan `PushService`:

- Token perangkat didaftarkan ke `POST /warga/devices` setiap kali masuk (perangkat terikat ke sesi).
- Kanal Android `darurat` (prioritas maksimal, bersuara) dan `umum` dibuat saat aplikasi dibuka.
- Saat aplikasi terbuka, push ditampilkan lewat notifikasi lokal.
- Mengetuk notifikasi membuka layar terkait (`EMERGENCY` → detail peringatan), juga saat aplikasi masih tertutup.

Web/PWA dan iOS belum menerima push: butuh konfigurasi Firebase web (+ VAPID key) dan
`GoogleService-Info.plist` + APNs key.

## Struktur

```text
lib/
├── app/          # root app, services (AppScope), router + guard, shell tab
├── core/
│   ├── config/   # --dart-define
│   ├── network/  # ApiClient (dio, refresh token sekali jalan), ApiException, token store
│   ├── format/   # tanggal WIB, validator
│   ├── files/    # pilih & simpan berkas
│   └── widgets/  # AsyncView, PagedListView, AuthImage, form parts, state widgets
└── features/
    ├── account/        # auth, sesi, profil, KK, anggota, KTP, kontak RT
    ├── home/
    ├── letters/
    ├── complaints/
    ├── announcements/
    ├── notifications/
    ├── profile/        # bantuan
```

Setiap fitur: `domain/` (model + parsing JSON), `data/` (repository ke API), `presentation/` (layar).

## Keamanan dan CCTV

Tombol darurat (pengganti SOS) sudah memakai API Tombol Darurat v1.0. Laporan keamanan dan CCTV
belum diaktifkan di FE sampai backend menyediakan endpoint resminya. Kontrak yang perlu disediakan BE:

```text
GET/POST /api/v1/security/incidents
GET      /api/v1/security/incidents/:id
GET      /api/v1/cctv/areas
GET      /api/v1/cctv/cameras
GET      /api/v1/cctv/cameras/:id/stream
```

Setelah endpoint dan response schema tersedia, modul akan diimplementasikan sebagai
repository API real, termasuk otorisasi role dan stream berumur pendek.
