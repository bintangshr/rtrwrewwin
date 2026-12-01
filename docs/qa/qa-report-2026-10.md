# Laporan QA — Oktober 2026

Cakupan: aplikasi Flutter warga (`mobile/lib/`, branch `fe_dev`) terhadap API Warga v1.7 ([`../architecture/api-warga-v1.7.md`](../architecture/api-warga-v1.7.md)) dan server uji `http://localhost:4000/api/v1`.

## Ringkasan

- FE sudah memakai API warga untuk semua modul yang memiliki endpoint backend.
- SOS, keamanan, dan CCTV tetap masuk scope produk, tetapi seluruh implementasi demo sudah dikeluarkan dari production flow. Modul akan diaktifkan setelah endpoint backend resminya tersedia.
- Peran pengurus dihapus dari aplikasi. Pengurus memakai dashboard web.
- `flutter analyze` bersih, 30 test lulus, `flutter build web` berhasil.
- `npm run typecheck` dan `npm run build` API berhasil setelah dependency dipasang.
- Ada temuan keamanan di backend yang perlu ditangani **sebelum** data warga asli masuk. Lihat bagian "Untuk BE" di bawah.

## FE — sudah ditangani

| Area | Perubahan |
|---|---|
| Jaringan | `ApiClient` (dio), Bearer token di `flutter_secure_storage`, refresh token sekali jalan untuk request 401 yang bersamaan, pemetaan error `{code,message,details}` ke pesan dan error per kolom |
| Status akun | Router guard: belum masuk, wajib ganti password, menunggu persetujuan RT, akun nonaktif. Kode 403 `PASSWORD_CHANGE_REQUIRED`/`VERIFICATION_PENDING`/`ACCOUNT_DISABLED` memuat ulang profil |
| Berkas privat | Foto KTP, foto pengaduan, gambar pengumuman, dan dokumen surat diunduh dengan header Authorization. Upload dibatasi JPG/PNG/PDF ≤ 5 MB sebelum dikirim |
| Konfigurasi | `API_BASE_URL` lewat `--dart-define`. Izin `INTERNET` di manifest utama. Cleartext hanya untuk IP server uji. Signing release dari `key.properties`. CI Flutter/API ditambahkan |
| UI/UX | Loading, error + coba lagi, pull-to-refresh, empty state di semua daftar. Waktu ditampilkan dalam WIB (`id_ID`). Copy bahasa Indonesia. Label semantik pada indikator penting |
| API v1.7 | Fitur iuran warga dihapus mengikuti v1.6: tab IPL, kartu IPL di Beranda, bayar/riwayat, dan notifikasi tipe IPL. Kontrak di repo diganti ke v1.7 |
| Test | Unit test: refresh token, error mapping, formatter, validator, redirect, parsing model. Widget test: alur masuk |

## FE — belum

| Item | Alasan / langkah |
|---|---|
| Push notification (FCM) | Butuh `google-services.json` / `GoogleService-Info.plist` dan konfigurasi Firebase web. Endpoint `/warga/devices` sudah siap |
| iOS | ATS belum mengizinkan HTTP ke server uji; tunggu HTTPS daripada membuka pengecualian |
| Keystore release | Buat keystore dan `mobile/android/key.properties` di mesin build |
| Dependency API | Audit npm masih menemukan 8 vulnerability transitive, 5 high. Upgrade harus dilakukan terencana dengan regression test, bukan `--force` tanpa verifikasi |
| SOS, keamanan, CCTV | Scope produk disetujui, tetapi backend belum memiliki route/schema resmi. FE tidak memakai data demo dan menunggu kontrak API |

## Untuk BE

Diperiksa langsung di kode `api/` pada `origin/main`.

| # | Tingkat | Temuan | Lokasi |
|---|---|---|---|
| 1 | Critical | Pendaftaran dengan NIK saja langsung terhubung ke KK yang diinput pengurus. Selama status PENDING, akun itu sudah bisa melihat foto KTP dan anggota keluarga serta menimpa data KK. Warga asli lalu ditolak `ALREADY_REGISTERED`. Usul: sembunyikan data pengurus selama PENDING atau minta verifikasi tambahan (No. KK / kode dari RT) | `household.service.ts` ±478–496, `warga/household/ktp/route.ts` (`allowUnverified: true`) |
| 2 | High | Server uji HTTP polos: password, token, NIK, KTP tidak terenkripsi di jalan | nginx |
| 3 | High | Rate limit membaca IP dari `X-Forwarded-For` yang bisa dipalsukan. Pastikan nginx menimpa header ini | `api/src/lib/request.ts` |
| 4 | High | Seed membuat akun pengurus dengan password `rw08-dev-123` tanpa wajib ganti. Ganti di server uji | seed Prisma |
| 5 | High | Respons daftar membocorkan apakah NIK/No. HP sudah terdaftar (`ALREADY_REGISTERED`, `PHONE_REGISTERED`, `NIK_RT_MISMATCH`) | register |
| 6 | Medium | Refresh token lama yang dipakai ulang tidak mencabut sesi; rate limit di memori; body tanpa `Content-Length` tidak dibatasi; approve/reject pendaftaran bisa balapan; pengajuan surat tanpa batas jumlah | — |
| 7 | Selesai | `PUT /warga/letters/:id` tanpa `files` mempertahankan lampiran lama. Dokumen v1.7 sudah menyebut perilaku ini | letters |
| 8 | High (PWA) | Preflight CORS dari origin web dijawab 204 tanpa `Access-Control-Allow-Origin`, jadi PWA diblokir browser | `CORS_ORIGINS` |

## Pertanyaan untuk BE

1. Origin PWA mana yang akan didaftarkan di `CORS_ORIGINS`, dan kapan server uji pindah ke HTTPS?
2. Apakah `/warga/letters` dan `/warga/complaints` akan mendukung `page`/`pageSize` seperti notifikasi dan pengumuman? Saat ini FE memuat semuanya sekaligus.
3. Daftar kode error di v1.7 §3 masih menyebut `PROOF_REQUIRED`, `OLDEST_FIRST`, `PERIOD_NOT_PAYABLE`, dan `NOT_PENDING` dari fitur iuran. Apakah kode ini masih dipakai endpoint warga, atau bisa dihapus dari dokumen?
4. Apakah respons 429 menyertakan `Retry-After`?
5. Sediakan dan dokumentasikan endpoint SOS, security incident, dan CCTV. Fitur tersebut tetap scope aplikasi, bukan fitur demo.
