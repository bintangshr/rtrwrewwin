# Audit QA Menyeluruh — Rewwin RW 08 (9 Oktober 2026)

Branch `fe_dev`. Cakupan: aplikasi warga Flutter (`lib/`, `test/`, `android/`, `ios/`, `web/`), API (`api/`), dashboard pengurus (`dashboard/`), CI, environment, dan server uji `localhost:4000`. Audit bersifat read-only terhadap kode; satu-satunya kode yang dijalankan adalah build, test, audit dependency, dan satu widget test sementara (sudah dihapus) untuk membuktikan E-03.

Laporan sebelumnya: [`qa-report-2026-10.md`](qa-report-2026-10.md). Statusnya dirangkum di bagian 6.

## 1. Ringkasan

**Belum siap dipakai dengan data warga asli.** Lima hal wajib ditutup lebih dulu:

1. **B-01 (Critical)** — siapa pun yang tahu NIK warga yang sudah diinput pengurus bisa mendaftar dengan NIK itu, lalu sebelum RT meninjau sudah bisa melihat foto KTP dan data keluarga, mengubah data KK, dan menimpa No. HP.
2. **INF-01 / E-01 / A-06** — server uji hanya HTTP; aplikasi release memakai URL HTTP itu sebagai default. Password, NIK, token, dan foto KTP lewat tanpa enkripsi.
3. **A-01** — rate limit login memakai IP dari `X-Forwarded-For` yang bisa dipalsukan, sehingga brute force password pengurus dan warga tidak terbatas.
4. **C-01 / F-01** — foto KTP bisa dibuka lewat lampiran surat oleh Sekretaris RW dan pengurus RT selain Ketua/Sekretaris.
5. **A-03** — akun seed `admin.rw08` memakai password contoh yang diketahui dan tidak wajib ganti.

Yang sudah baik: JWT (HS256 terkunci, `iss`/`aud`, TTL 15 menit, sesi dicek di DB), argon2id dengan verifikasi dummy, AES-256-GCM untuk NIK/KTP, default-deny RBAC, optimistic locking pada surat/pengaduan/iuran, penomoran surat atomik, escaping XML/HTML, tidak ada XSS di dashboard, tidak ada IDOR antar RT, tidak ada secret di repo maupun riwayat git.

### Jumlah temuan (setelah duplikat digabung)

| Tingkat | Jumlah |
|---|---|
| Critical | 1 |
| High | 11 |
| Medium | 54 |
| Low | 82 |
| Info | 12 |
| **Total** | **160** |

Duplikat lintas area digabung ke satu ID utama; ID lain dicantumkan di kolom "Sama dengan".

## 2. Hasil pemeriksaan otomatis

| Pemeriksaan | Hasil |
|---|---|
| `flutter analyze` | Tanpa masalah |
| `flutter test` | 29 test lulus |
| API `tsc --noEmit` | Lolos |
| API `next build` | Sukses (119 route + middleware) |
| API `npm audit --omit=dev` | 8 kerentanan (5 high, 3 moderate), sama dengan laporan lama: `postcss` (via `next@15.5.27`), `image-size` (via `html-to-docx`), `deepmerge-ts` (via prisma), `uuid` (via `exceljs`) |
| Dashboard `npm audit` (lockfile) | 0 kerentanan |
| Test otomatis API | Tidak ada (0 file, tidak ada script `test`) |
| Test otomatis dashboard | Tidak ada; dashboard juga tidak masuk CI |
| Secret di file ter-track & riwayat git | Tidak ada (`.env`, keystore, private key tidak pernah ter-commit) |
| Widget test sementara logout (E-03) | Gagal di 4 layar: `Null check operator used on a null value` |

## 3. Environment, CI, dan server uji

| ID | Tingkat | Lokasi | Temuan | Rekomendasi |
|---|---|---|---|---|
| INF-01 | High | Server uji | Hanya HTTP, tanpa TLS/HSTS. Sama dengan A-06, E-01. | Pasang domain + HTTPS (Let's Encrypt) sebelum data asli. |
| INF-02 | Medium | Server uji, env `CORS_ORIGINS` | Preflight `OPTIONS` mengembalikan 204 tanpa `Access-Control-Allow-Origin`, termasuk untuk `http://localhost:5173`. PWA warga dan dashboard dari origin itu diblokir browser. | Isi `CORS_ORIGINS` dengan origin dashboard dan PWA yang sebenarnya; restart API. |
| INF-03 | Medium | Server uji vs `api/src/middleware.ts` | Header live (`Referrer-Policy: strict-origin-when-cross-origin`, tanpa `Permissions-Policy`) tidak sama dengan kode (`no-referrer` + `Permissions-Policy`). Build yang berjalan lebih lama dari repo, atau nginx menimpa header. | Deploy ulang dari `fe_dev`, catat commit yang berjalan (mis. endpoint `/health` dengan versi). |
| INF-04 | Low | nginx | `Server: nginx/1.24.0 (Ubuntu)` membocorkan versi. | `server_tokens off;` |
| INF-05 | Medium | `.gitlab-ci.yml` | Dashboard tidak punya job (typecheck/build tidak pernah dicek). Job audit `allow_failure: true` sehingga 5 high tidak pernah menggagalkan pipeline. Tidak ada job test API, `prisma validate`, atau cek migrasi. | Tambah job `dashboard_verify`; jadikan audit blocking setelah upgrade; tambah test API (X-01). |
| INF-06 | Medium | `api/package.json` | 8 kerentanan dependency (lihat bagian 2). Sama dengan A-19. | `npm audit fix` non-breaking untuk `image-size`; naikkan `next` ke patch yang memuat `postcss` aman; evaluasi pengganti `html-to-docx`. |
| INF-07 | Low | `lib/core/config/app_config.dart:9`, `README.md`, Postman | IP server uji tertanam sebagai default di app dan dokumentasi. Bagian dari E-01. | Default kosong/HTTPS; wajib `--dart-define` saat release. |
| INF-08 | Info | Konfigurasi nginx tidak ada di repo | Batas body (`client_max_body_size`), penimpaan `X-Forwarded-For`, dan TLS tidak terdokumentasi. Berkaitan dengan A-01, A-02. | Simpan contoh konfigurasi nginx di repo (`deploy/nginx.conf`). |

Port scan dan enumerasi path pada server live tidak dijalankan (diblokir pemeriksa otomatis); perlu persetujuan pemilik server bila ingin dilakukan.

## 4. Temuan per area

Kolom "Lokasi" memakai path relatif dari folder area (`api/src/…`, `mobile/lib/…`, `dashboard/src/…`).

### 4.1 Lintas area

| ID | Tingkat | Temuan | Sama dengan | Rekomendasi |
|---|---|---|---|---|
| X-01 | High | API dan dashboard tanpa test otomatis. Engine iuran, matriks RBAC, rotasi sesi, state machine surat, dan alur approve tidak terlindungi regresi. Flutter punya 29 test tetapi tidak mencakup `SessionController`, reorder anggota, PopScope, unduhan. | A-20, B-20, C-24, D-09, E-33, F-19 | Vitest untuk `api/src/lib`, `period.ts`, `due.engine.ts`; integration test auth/RBAC/surat dengan Postgres di CI; Vitest + Testing Library di dashboard; test Flutter untuk E-03–E-08. |
| X-02 | Medium | Daftar kode error di `docs/architecture/api-warga-v1.7.md` §3 usang: masih memuat `PROOF_REQUIRED`/`OLDEST_FIRST`/`PERIOD_NOT_PAYABLE`; tidak memuat `HOUSEHOLD_MOVED`, `RENTAL_REQUIRED`, `RENTAL_NOT_ALLOWED`, `WRONG_PASSWORD`, `TOO_MANY_FILES`, `INVALID_PHOTO`. 429 tanpa `Retry-After`. | B-21, C-19, D-22, E-19 | Perbarui §3 dan §7; tambah header `Retry-After`. |
| X-03 | Medium | CORS tidak mengirim `Access-Control-Expose-Headers: Content-Disposition`; nama file unduhan hilang di PWA dan dashboard. | E-02, F-08 | Tambahkan di `api/src/middleware.ts`. |

### 4.2 API — fondasi, auth, konfigurasi (`api/src/lib`, middleware, prisma)

| ID | Tingkat | Lokasi | Temuan | Sama dengan | Rekomendasi |
|---|---|---|---|---|---|
| A-01 | High | `lib/request.ts:5` | IP dari elemen pertama `X-Forwarded-For` (diisi klien) → rate limit login/daftar/lupa password/verify bisa dilewati; IP di sesi dan audit bisa dipalsukan. | B-03, C-22 | Baca `X-Real-IP` yang di-set nginx (`$remote_addr`), atau hop tepercaya terakhir. |
| A-02 | High | `lib/validation.ts:84-89`, `lib/upload.ts:19-23,52-57`, `lib/image.ts:30-36` | Batas ukuran hanya dari header `Content-Length`; request chunked dibuffer penuh → DoS memori, termasuk di endpoint publik. | B-08, C-08, D-13 | `client_max_body_size` di nginx + baca stream dengan penghitung byte. |
| A-03 | High | `prisma/seed.ts:69`, `.env.example:20`, README, Postman | Akun seed dengan password contoh, `mustChangePassword: false`, seed tidak menolak production. | B-19 | `mustChangePassword: true`, tolak di production, rotasi password di server uji. |
| A-04 | Medium | `lib/auth/session.ts:36-50`, `lib/auth/warga.ts:41-58` | Refresh token tanpa deteksi reuse; refresh bersamaan saling timpa (tab lain logout acak). | B-09, F-03 | `updateMany` bersyarat hash lama; cabut sesi bila reuse; masa tenggang beberapa detik. |
| A-05 | Medium | `lib/rate-limit.ts:4-13` | Bucket di memori, tidak pernah dibersihkan, hilang saat restart; kunci per IP+akun memungkinkan password spraying; argon2id memperbesar beban. | B-03 | Redis/tabel DB dengan TTL; limit per akun global; `Retry-After`. |
| A-06 | Medium | `lib/env.ts:19,49-52`, `middleware.ts:33-35` | `COOKIE_SECURE=false` diizinkan di production tanpa peringatan. | INF-01 | Tolak di production. |
| A-07 | Medium | `lib/env.ts:10,21` | `CORS_ORIGINS` dan `PUBLIC_VERIFY_URL` default localhost; validasi env baru di request pertama. QR surat bisa mengarah ke localhost. | C-14 | Wajibkan saat production; validasi saat start. |
| A-08 | Medium | `lib/crypto.ts:7,14,29-34` | Satu kunci untuk semua data, tanpa ID kunci/versi, tanpa AAD → tidak ada jalur rotasi. | | Format `v2.<kid>`, kunci per jenis data, AAD `table:id`. |
| A-09 | Low | `lib/rbac.ts:225-227`; migrasi init | RT_ADMIN dengan `rtId` null → filter `{rtId: undefined}` diabaikan Prisma (lihat semua RT). | B-15 | Tolak RT_ADMIN tanpa `rtId`; CHECK constraint. |
| A-10 | Low | `lib/rbac.ts:93-117,161-164` | `settings` tidak ada di `ROUTE_MODULES`: Sekretaris/Bendahara RW 403 di logo; sub-menu TTD ditawarkan ke Sekretaris padahal API menolak. | B-13 | Selaraskan pemetaan; test matriks akses. |
| A-11 | Low | `middleware.ts:6-21,37-42` | `Vary: Origin` hanya untuk origin diizinkan; preflight 204 untuk semua origin; tidak ada CSP pada respons file. | | Selalu `Vary: Origin`; CSP `default-src 'none'`. |
| A-12 | Low | `lib/errors.ts:49-61` | `P2025`/`P2003` jadi 500; objek error Prisma lengkap (bisa memuat PII) masuk log. | | Petakan ke 404/409; log ringkas. |
| A-13 | Low | `auth/login/route.ts:40`, `warga.service.ts:32` | Identifier mentah (bisa berisi password salah ketik) tersimpan di audit. | | Simpan tersamar; retensi audit. |
| A-14 | Low | `lib/image.ts:89-123` | Data setelah EOI dan APPn lain ikut tersimpan; tanpa batas dimensi piksel. | | Potong setelah EOI, batasi dimensi, idealnya re-encode. |
| A-15 | Low | `lib/storage.ts:10,22-23` | File tanpa `mode` eksplisit; lokasi bergantung `cwd`; file yatim saat transaksi gagal. | | `0o600`/`0o700`, path absolut dari env, job pembersih. |
| A-16 | Low | `lib/auth/current-user.ts:38` | Guard tidak cek `expiresAt` sesi; tidak ada pembersihan sesi kedaluwarsa. | | Cek `expiresAt`; job pembersih. |
| A-17 | Low | `lib/validation.ts:64-70` | Kebijakan password menerima `Password1`. | | Daftar password umum, min 10. |
| A-18 | Low | `lib/push.ts` | `fetch` FCM tanpa timeout; token OAuth tidak di-reset saat 401. | | `AbortSignal.timeout`, reset cache. |
| A-21 | Low | migrasi `dynamic_fees`, `rw_deposits` | Migrasi destruktif tanpa arsip; tidak ada CHECK constraint nominal/periode. | D-20, D-23 | Backup wajib sebelum migrasi; CHECK constraint. |
| A-22 | Low | `api/.gitignore`, `dashboard/.gitignore`, Postman | `.env.production` tidak di-ignore; kredensial warga uji (`085711110001`/`WargaAwal1`) di Postman. | F-33 | Pola `.env*` + `!.env.example`; kosongkan dan rotasi. |
| A-23 | Info | `api/README.md` | `db:migrate -- --name init` untuk setup; tidak ada bagian deploy/nginx. | INF-08 | Pakai `db:deploy`; dokumentasikan nginx. |
| A-24 | Info | `lib/auth/session.ts:75-77`, `tokens.ts:40` | Atribut cookie saat logout tidak sama dengan saat set; skema `Bearer` case-sensitive. | | Samakan; parse case-insensitive. |

### 4.3 API — warga, akun, pengguna

| ID | Tingkat | Lokasi | Temuan | Sama dengan | Rekomendasi |
|---|---|---|---|---|---|
| B-01 | **Critical** | `modules/households/household.service.ts:474-496`; `warga/household/ktp/route.ts:10,17`; `warga/household/route.ts`, `members/route.ts` | Daftar dengan NIK yang sudah diinput pengurus langsung tertaut ke KK itu dan menimpa `phone`. Akun PENDING (`allowUnverified: true`) bisa unduh KTP, lihat anggota/kontrak, ubah data KK; `phone` tetap tertimpa walau ditolak; warga asli kena `ALREADY_REGISTERED`. Lihat KTP oleh warga tidak diaudit. | Lama #1 | Blokir KTP/anggota/PATCH untuk PENDING pada KK `STAFF`; faktor kedua (No. KK atau kode undangan RT); simpan nomor di `pendingPhone` sampai disetujui. |
| B-02 | High | `household.service.ts:450-452,480-484,514-517` | Kode error daftar berbeda-beda → enumerasi NIK/HP terdaftar. | Lama #5 | Satu respons umum; detail hanya ke RT. |
| B-04 | Medium | `auth/login/route.ts:27` | Kunci limit dari identifier mentah: `0812…`, `62812…`, `+62812…` dihitung terpisah. | | Normalisasi dulu atau pakai `user.id`. |
| B-05 | Medium | `modules/notifications/notification.service.ts:18,75-78`; `household.scope.ts:7-9` | Notifikasi per KK, bukan per akun: pemegang akun berikutnya/PENDING membaca riwayat. Akun PENDING menerima push pengumuman. | | Per `accountId` atau filter `createdAt`; kecualikan non-APPROVED. |
| B-06 | Medium | `household.service.ts:522-559` | Approve/reject balapan; notifikasi "disetujui" bisa terkirim padahal akhirnya REJECTED. | Lama #6d | `updateMany where approval: PENDING`, 409 bila 0. |
| B-07 | Medium | `household.service.ts:327-356`; model `Household` | Tanpa `version`; `deleteMany`+`createMany` anggota/rental bisa ganda saat bersamaan. | F-11 | `version` di Household atau `FOR UPDATE`. |
| B-10 | Low | `households/password-requests/route.ts`; `password-reset.service.ts:41-64` | Daftar permintaan reset tanpa guard peran; maks 100; hitungan tidak konsisten. | | `requireHouseholdManager`, pagination. |
| B-11 | Low | `password-reset.service.ts:20-74` | Limit 3/hari/nomor bisa dilewati variasi format; dismiss bisa menimpa DONE. | | Normalisasi; update bersyarat status. |
| B-12 | Low | `household-import.service.ts:98-199` | Xlsx dimuat sebelum batas baris (zip bomb); 500 bila RT sudah dihapus; pesan membocorkan NIK di RT lain. | | Batas dekompresi/baris; pesan netral. |
| B-14 | Low | `household.service.ts:121-126` | Pencarian NIK 16 digit tersedia untuk peran yang tidak boleh melihat NIK. | F-29 | Batasi ke identity viewer; audit. |
| B-16 | Low | `household.service.ts:64-111` | `phone`, `ownerPhone`, `dob` dikirim ke semua pengurus RT termasuk Staf/Bendahara. | | Tampilan ringkas untuk non-manager. |
| B-17 | Low | `household.service.ts:341` | Audit perubahan KK tanpa nilai lama/baru (termasuk No. HP login). | | Simpan before/after untuk `phone`/`headName`. |
| B-18 | Low | `household.service.ts:253,522-526` | `movedAt` boleh masa depan; pendaftaran di KK MOVED masih bisa di-approve. | D-17 | Validasi tanggal; tolak approve KK non-ACTIVE. |
| B-22 | Low | `notification.service.ts:60-67` | Upsert token FCM memindahkan token dari akun lain. | | Verifikasi kepemilikan. |
| B-23 | Low | `lib/me.ts:13`; `household.service.ts:518` | `rw.findFirst()` tanpa `orderBy`; P2034 dipetakan ke `ALREADY_REGISTERED`. | | `currentRw()`; P2034 → `CONFLICT`. |
| B-24 | Low | `household.schema.ts:113-121` | NIK hanya dicek 16 digit; NIK acak bisa "mengunci" NIK orang lain. | | Validasi struktur NIK; kuota antrean per RT. |

### 4.4 API — surat, template, pengaduan, pengumuman

| ID | Tingkat | Lokasi | Temuan | Sama dengan | Rekomendasi |
|---|---|---|---|---|---|
| C-01 | High | `modules/letters/letter.service.ts:366-380`, `:141-142` | Lampiran `ktp` hanya dijaga `assertCanAccessLetters`, tanpa `requireIdentityViewer` → Sekretaris RW, Staf/Bendahara RT ber-izin `letter.sign_rt` bisa melihat KTP (tercatat di audit). Pratinjau memuat NIK/No. KK lengkap. | F-01 | `requireIdentityViewer` untuk `ktp`; sembunyikan item KTP untuk peran lain. |
| C-02 | High | `modules/settings/letter-number.ts:21`; `letter.service.ts:180-218` | Format nomor tanpa `{tahun}` diizinkan; counter reset per tahun → sejak 1 Januari setiap TTD final gagal 409 dan tidak pulih sendiri. | | Wajibkan `{tahun}` atau counter tidak reset. |
| C-03 | Medium | `modules/letters/docx-images.ts:9,75-90`; `letter.render.ts:84-94` | Warga bisa mengetik `@@IMG_ttd_rw@@`/`@@IMG_cap_rw@@` di isian → TTD/cap resmi muncul di posisi pilihan warga pada surat ber-QR. | | Token acak per render, atau tolak pola `@@IMG_` di input. |
| C-04 | Medium | `letter.service.ts:313-335`; `letter.render.ts` | Regenerate merender ulang dari template/KK/cap saat ini → isi surat SIGNED berubah dengan nomor & QR tetap valid. | | Snapshot data render + hash dokumen final; jangan hapus file template yang dirujuk. |
| C-05 | Medium | `letter-template.service.ts:166-184` | Ganti template/fields tidak memvalidasi surat yang sedang berjalan → isian wajib baru tercetak kosong. | | Versi template per surat. |
| C-06 | Medium | `modules/letters/pdf.ts:25-53`; `letter.service.ts:226,291-345` | Antrean LibreOffice global tanpa batas, sinkron dalam request; TTD massal 50 surat berurutan → timeout proxy; spam pratinjau memblok TTD. | | Batas antrean, cache pratinjau per versi, background job. |
| C-07 | Medium | `app/api/v1/warga/letters/route.ts:17-28` | Pengajuan surat tanpa rate limit dan tanpa batas surat aktif. | Lama #6 | `hit()` per akun; batas surat aktif per KK. |
| C-09 | Low | `letter.service.ts:322-334` | Regenerate menelan error lalu 200. | | Kembalikan error. |
| C-10 | Low | `letter.service.ts:350`; `lib/upload.ts:81` | Nomor `001/RW08/X/2026` → nama file jadi `2026.pdf`. | | Ganti `/` sebelum `safeFileName`. |
| C-11 | Low | `letter.schema.ts:38` | Tanggal `2026-13-01` lolos regex → tercetak "NaN undefined NaN". | | `z.iso.date()`. |
| C-12 | Low | `pdf.ts:40-56`; `letter-templates/docx.ts:30-32` | Cek zip bomb memakai ukuran yang dideklarasikan; timeout tidak membunuh `soffice.bin`; link eksternal docx (SSRF). Hanya Ketua RW yang upload. | | Tolak `TargetMode="External"`; kill process group; LibreOffice tanpa jaringan. |
| C-13 | Low | `letter-warga.service.ts:76-77` | Lampiran PDF tidak dibersihkan (kontrak menyebut metadata dihapus). | D-14 | Dokumentasikan atau sanitasi. |
| C-15 | Low | `letter-warga.service.ts:183` | Tidak ada status pencabutan surat; QR tetap valid. | | Status REVOKED. |
| C-16 | Low | `announcement.service.ts:41-45,190-191` | RW admin mana pun/RT lain berizin bisa edit pengumuman orang lain, bertentangan dengan pesan "Hanya pembuat". | | Cek `authorId` atau ubah dokumen. |
| C-17 | Low | `letter.render.ts:34-79` | Alur RW_ONLY tetap mencetak nama Ketua RT; jabatan penanda tangan RT selalu "Ketua RT". | | Kosongkan; variabel `jabatan_ttd_rt`. |
| C-18 | Low | `verify/[hash]/route.ts:11` | 404 dengan body `{valid:false}` di luar format error standar. | | Dokumentasikan. |
| C-20 | Low | `letter-warga.service.ts:110-121` | POST mengembalikan `events: []`, GET berisi SUBMIT. | | Ambil ulang setelah event dibuat. |
| C-21 | Low | `letter-warga.service.ts:56-58`; `complaint-warga.service.ts:51-54` | `/warga/letters` dan `/warga/complaints` tanpa pagination. | Lama Q2 | `page`/`pageSize`. |
| C-23 | Info | `letter-warga.service.ts:137-154` | Alur TTD dibaca dari template saat ini; perubahan alur mengubah surat berjalan. | | Snapshot alur per surat. |
| C-25 | Info | `pdf.ts:24`; `html.ts`; `docx-images.ts:85` | Komentar usang; penanda terpotong antar-paragraf gagal saat render. | | Render uji saat template disimpan. |

### 4.5 API — keuangan

| ID | Tingkat | Lokasi | Temuan | Sama dengan | Rekomendasi |
|---|---|---|---|---|---|
| D-01 | High | `modules/finance/due.engine.ts:69-78,110-112`; `household.schema.ts:96` | Jumlah KK untuk tagihan dihitung ulang dari tabel KK; RT bisa menandai pindah mundur atau menghapus KK sehingga tunggakannya turun tanpa jejak. Bertentangan dengan "jumlah KK dibekukan" (`billing-rt-rw.md:68`). | | Snapshot jumlah KK per (iuran, RT, periode); larang `movedAt` mundur melewati periode jatuh tempo. |
| D-02 | Medium | `household.scope.ts:12` | `joinedAt = approvedAt ?? createdAt`: KK yang diinput belakangan tidak dihitung di bulan awal. | | Tanggal mulai tinggal / snapshot. |
| D-03 | Medium | `due.engine.ts:97-156` | Iuran tahunan yang dibuat setelah bulan jatuh tempo langsung OVERDUE tahun pertama. | | Mulai dari tahun jatuh tempo ≥ `startPeriod`. |
| D-04 | Medium | `due.service.ts:290-308` | Tarif yang sudah berlaku (termasuk bulan berjalan) bisa ditimpa; tidak konsisten dengan aturan delete. | | Tolak `<= current`; optimistic lock. |
| D-05 | Medium | `due.engine.ts:233-255` | Setoran tidak wajib dari tunggakan terlama; `OLDEST_FIRST` tidak lagi dipakai. | X-02 | Wajibkan urutan, atau perbarui dokumen. |
| D-06 | Medium | `cash.service.ts`; `deposit.service.ts:242-257`; `report.service.ts:96-113` | Cek periode terbuka di luar transaksi → transaksi bisa masuk bulan yang baru ditutup. | | Cek di transaksi yang sama + kunci per buku. |
| D-07 | Medium | `settings.service.ts:53` | Perubahan rekening tujuan setoran tidak diaudit nilainya. | | Audit before/after; notifikasi Ketua RW. |
| D-08 | Medium | `finance.common.ts:20-23`; `report.service.ts:118-127` | Bendahara sendirian bisa void, buka buku, tutup ulang → tanpa pemisahan tugas. | | Reopen/void hanya Ketua RW atau dua persetujuan. |
| D-10 | Low | `finance.schema.ts:6-11` | `amount Int`; total perkalian tidak divalidasi → bisa 500. | | Validasi total atau `BigInt`. |
| D-11 | Low | `deposit.service.ts:216-229` | Approve tidak menghitung ulang item; `endPeriod` bisa dipendekkan saat ada PENDING. | | Validasi ulang saat approve. |
| D-12 | Low | `cash.service.ts:116-133` | Audit kas tidak lengkap; delete tanpa `version`. | | Before/after; `version`. |
| D-14 | Low | `finance.common.ts:60-62` | Bukti PDF hanya dicek magic byte. | C-13 | Batasi ke gambar atau sanitasi. |
| D-15 | Low | `due.service.ts:184` | `getDue` memakai `new Date()`, `listDues` memakai `ctx.today`. | | Pakai `ctx.today`. |
| D-16 | Low | `finance.common.ts:33-36` | Buku kas bisa dobel saat akses pertama bersamaan. | | Unique/upsert. |
| D-17 | Low | `household.service.ts:253` | `movedAt` default `new Date()` UTC → tandai pindah 00.00–06.59 WIB tanggal 1 jatuh ke bulan sebelumnya. | B-18 | `todayWib()`. |
| D-18 | Low | `deposit.service.ts:93-95` | Tanggal bayar setoran tanpa batas bawah. | | Batas bawah `billingStart`. |
| D-19 | Low | `due.service.ts:404-419` | `arrearsOf` dihitung hingga 3× per iuran; summary memuat semua KK tiap panggilan. | | Cache hasil. |
| D-24 | Info | `deposit.service.ts:201,221` | Tanggal kas setoran: tanggal bayar vs tanggal verifikasi. | | Tampilkan keduanya. |
| D-25 | Low | `deposit.service.ts:315-321` | Pembatalan oleh RT tidak satu transaksi dengan audit. | | `$transaction`. |
| D-21 | Info | `report.service.ts:163-172` | Ekspor Excel aman dari formula injection. | | Pertahankan. |

### 4.6 Aplikasi warga Flutter

| ID | Tingkat | Lokasi | Temuan | Sama dengan | Rekomendasi |
|---|---|---|---|---|---|
| E-01 | High | `lib/core/config/app_config.dart:7-10`; `android/.../network_security_config.xml` | Default URL HTTP ikut ke release; cleartext diizinkan untuk semua build type. | INF-01, INF-07 | Gagalkan build release bila `http://`; cleartext hanya di `src/debug`. |
| E-02 | High | `lib/core/network/api_client.dart:162-164`; `letters/presentation/letter_detail_screen.dart:66-78` | "Unduh surat" di PWA gagal tanpa pesan: nama file tak terbaca (X-03) dan `ArgumentError` dari `saveFile` web tidak ditangkap. | X-03 | Ekstensi dari `contentType`; tangkap semua error; pesan sukses. |
| E-03 | Medium | `account_tab.dart:61`, `household_form_screen.dart:124`, `members_screen.dart:109`, `ktp_screen.dart:71` | **Terbukti dengan widget test**: logout/sesi berakhir memicu `Null check operator used on a null value` di keempat layar (profil dikosongkan sebelum router pindah). Release: layar abu-abu sekilas + laporan crash. | | `profile` nullable dengan fallback, atau tidak membangun ulang saat `signedOut`. |
| E-04 | Medium | `members_screen.dart:68-75` | **Terkonfirmasi**: `onReorderItem` sudah menyesuaikan `newIndex`, kode mengurangi 1 lagi → urutan anak tersimpan salah. | | Hapus `if (newIndex > oldIndex) newIndex -= 1;`. |
| E-05 | Medium | `letter_form_screen.dart:159`; `letters_tab.dart:43-46`; `home_tab.dart:99-100` | `pushReplacement` membuat future `push` pemanggil tidak pernah selesai → daftar surat/Beranda tidak memuat surat baru. | | Reload setelah `push` apa pun hasilnya. |
| E-06 | Medium | `letter_form_screen.dart:221,244`; `complaint_form_screen.dart` | `_dirty = true` tanpa `setState` → back tanpa konfirmasi, isian hilang. | | `setState` atau listener controller. |
| E-07 | Medium | `household_form_screen.dart` | Tanpa `PopScope`; perubahan data KK hilang tanpa peringatan. | | Guard dirty. |
| E-08 | Medium | `letters_tab.dart:53-58`; `home_tab.dart:96-100`; `letter_form_screen.dart:278-285` | "Ajukan surat" tampil walau KK belum lengkap → ditolak `HOUSEHOLD_INCOMPLETE` setelah mengisi; tautan selalu ke `/household` walau yang kurang KTP. | | Cek `household.complete` sebelum buka form; arahkan sesuai `missing[].key`. |
| E-09 | Medium | `app/app_router.dart:60-73` | Refresh/deep link di PWA selalu mendarat di Beranda. | | Simpan tujuan (`?from=`). |
| E-10 | Medium | `core/network/token_store.dart:22`; `web/index.html` | Di web, kunci AES disimpan di localStorage di sebelah token; tanpa CSP → XSS bisa membaca refresh token 30 hari. | | Token di memori + refresh via cookie httpOnly; CSP. |
| E-11 | Medium | `MainActivity.kt`; `ktp_screen.dart` | Tanpa `FLAG_SECURE`; KTP terekam screenshot/recent apps. | | `FLAG_SECURE` di layar KTP. |
| E-12 | Medium | `android/app/build.gradle.kts:45-49` | Release jatuh ke kunci debug bila `key.properties` tidak ada. | | Gagalkan task release. |
| E-13 | Medium | `core/widgets/auth_image.dart:23-58` | Cache 40 gambar tanpa batas byte; decode resolusi penuh → risiko OOM. | | Batas byte; `cacheWidth`. |
| E-14 | Medium | `core/files/file_actions.dart:20-51` | Tanpa kamera/kompresi; foto HP >5 MB ditolak. | | Opsi kamera + kompres klien. |
| E-15 | Low | `session_controller.dart:36-55` | Error penyimpanan token → splash berputar terus. | | Tangkap semua error. |
| E-16 | Low | `AndroidManifest.xml` | Backup tidak dimatikan (secure storage gagal setelah restore). | | `allowBackup="false"`. |
| E-17 | Low | `api_client.dart:210-263` | Refresh gagal karena jaringan tampil sebagai "token tidak valid". | | Teruskan error jaringan. |
| E-18 | Low | `session_controller.dart:142-148` | Server mengembalikan 401, bukan 403 `ACCOUNT_DISABLED` → cabang klien mati. | | Sepakati kode. |
| E-20 | Low | `letter_detail_screen.dart:180-182` | Isian `""` tampil kosong, bukan `-`. | | Perlakukan string kosong. |
| E-21 | Low | `letter_form_screen.dart:184-219` | Isian angka menerima koma; server hanya titik. | | Digit saja. |
| E-22 | Low | `household_form_screen.dart` | Status tinggal tidak divalidasi; error `rental.ownerName` tidak dipetakan. | | Wajib bila ada di `missing`. |
| E-23 | Low | `account_tab.dart:18-27`; `session_controller.dart:104-115` | Logout tanpa indikator (bisa 15 detik offline); badge tidak di-reset. | | Hapus lokal dulu, server di latar. |
| E-24 | Low | `app/app_shell.dart` | Tab tidak di URL, dibangun ulang tiap pindah; back keluar app. | | `StatefulShellRoute`. |
| E-25 | Low | `app/app_router.dart` | Tanpa `errorBuilder` (404 bahasa Inggris). | | Halaman 404 Indonesia. |
| E-26 | Low | `metric_card.dart`, `status_chip.dart`, `app_theme.dart` | Kontras teks meta ≈2,6:1; tombol tinggi tetap. | | Warna muted; tinggi minimal. |
| E-27 | Low | `paged_list_view.dart`; `announcements_tab.dart` | Error saat daftar kosong tak terlihat; buka item me-reset ke halaman 1. | | Tampilkan error; update satu item. |
| E-28 | Low | `complaint_detail_screen.dart:63-72` | Foto pengurus terlepas dari timeline. | | Foto di entri timeline. |
| E-29 | Low | `letter_form_screen.dart:40-47` | Form revisi tidak cek `canEdit`. | | Cek sebelum buka form. |
| E-30 | Low | `demo_banner.dart`, `app_role.dart`, `app_status_badge.dart` | Sisa kode demo/IPL. | | Hapus. |
| E-31 | Low | `web/index.html`, `manifest.json` | Deskripsi usang; tanpa `lang="id"`. | | Perbarui. |
| E-32 | Low | `app_theme.dart:7` | Google Fonts runtime fetch. | | Bundel Inter. |
| E-34 | Info | `ios/Runner/Info.plist` | ATS memblokir HTTP; orientasi beda dengan PWA. | | Tunggu HTTPS. |
| E-35 | Low | `session_controller.dart:117-128` | Token disimpan sebelum `me()` sukses. | | Simpan setelah `me()`. |
| E-36 | Low | `notifications_screen.dart:52` | Warga PENDING menekan notifikasi surat dialihkan tanpa penjelasan. | | Pesan "menunggu persetujuan". |
| E-37 | Info | `DESIGN.md:45` | Entry SOS belum ada (menunggu endpoint). | | Pantau kontrak BE. |
| E-38 | Low | `test/widget_test.dart:21` | Test memakai `INVALID_CREDENTIALS`, server mengirim `UNAUTHORIZED`. | | Samakan. |
| E-39 | Low | `session_controller.dart:99-102` | Ganti password sukses tapi reload profil gagal → tampil error. | | Pisahkan pesan. |
| E-40 | Low | `rt_contact_screen.dart:96-101` | URL WhatsApp dari server tanpa cek skema. | | Hanya `https://wa.me`. |

Catatan UX lain (Low): pesan centang persetujuan di layar daftar muncul sebagai banner, bukan di dekat checkbox; layar lupa password tanpa tombol "hubungi RT".

### 4.7 Dashboard pengurus

| ID | Tingkat | Lokasi | Temuan | Sama dengan | Rekomendasi |
|---|---|---|---|---|---|
| F-02 | Medium | `auth/AuthProvider.tsx`; API `session.ts:41-47` | Refresh 30 hari diperpanjang tiap pakai, tanpa timeout idle → sesi abadi di komputer bersama. | | Idle timeout klien + umur absolut sesi. |
| F-04 | Medium | `lib/api.ts:4`; API `session.ts:69` | Build tanpa `VITE_API_URL` diam-diam ke `http://localhost`; cookie `SameSite=Lax` menuntut dashboard & API satu site. | | Gagalkan build production; dokumentasikan topologi. |
| F-05 | Medium | `features/households/KtpSection.tsx:26` | KTP dimuat otomatis tiap detail dibuka (README menyebut "saat diminta"); audit `HOUSEHOLD_KTP_VIEW` membengkak. | | Tombol "Lihat KTP". |
| F-06 | Medium | `features/letters/LettersPage.tsx:59-73` | **Terkonfirmasi**: TTD massal mengambil ulang daftar saat konfirmasi (di luar `try`) → surat yang belum dilihat ikut ditandatangani; aktif walau belum punya TTD; Sekretaris RW mengesahkan a.n. Ketua tanpa keterangan. | | Kirim ID yang ditampilkan; `try` penuh; nonaktif bila tanpa TTD. |
| F-07 | Medium | `features/letters/LetterDetailPage.tsx:119-120` | **Terkonfirmasi**: `window.open(..., "noopener")` selalu `null` → lampiran terbuka **dan** terunduh; audit KTP dobel. | | `<a target="_blank" rel="noopener">`. |
| F-09 | Medium | `features/finance/shared.tsx:126-136` | `window.open` setelah `await` → diblokir popup (perlu verifikasi Safari). | | Buka jendela dulu atau modal. |
| F-10 | Medium | `DueFormDialog.tsx`, `VerifyTab.tsx`, `finance/shared.tsx`, `LetterDetailPage.tsx`, `CashTab.tsx` | 409 hanya menampilkan pesan, cache tidak di-refresh → 409 berulang. | | Handler konflik bersama. |
| F-11 | Medium | `HeadSection.tsx`, `MembersSection.tsx`, `ResidenceSection.tsx`, `TemplateDetailPage.tsx`, `SettingsTab.tsx`, `RtAdminsPage.tsx`, `ProfileSettingsPage.tsx` | Endpoint tanpa `version` → perubahan bersamaan saling timpa. | B-07 | `version` di API + UI. |
| F-12 | Medium | `VerifyTab.tsx:88`, `DuesTab.tsx`, `RtBillsDialog.tsx`, `SignatureSettingsPage.tsx`, `RtAdminsPage.tsx`, `AccountSettingsPage.tsx` | Setujui setoran, catat lunas, hapus nominal/TTD, toggle izin sekali klik tanpa konfirmasi. | | `ConfirmDialog` dengan ringkasan. |
| F-13 | Medium | `OverviewPage.tsx`; `RegistrationActions.tsx:106-111`; `ResetRequestsPanel.tsx` | Error query tidak tampil; panel pendaftaran `return null` saat gagal → pendaftar "hilang". | | `ErrorState` + coba lagi. |
| F-14 | Medium | `app/router.tsx`; `main.tsx` | Tanpa `errorElement`/error boundary; chunk gagal muat setelah deploy → halaman error bawaan Inggris. | | `errorElement` + "Muat ulang". |
| F-15 | Medium | `components/layout/AppShell.tsx:66,114` | Tidak responsif di HP (rail tetap + padding besar). | | Drawer/bottom-nav di bawah `md`. |
| F-16 | Medium | `components/ui/Table.tsx:21-22` | Baris tabel hanya bisa diklik mouse. | | `<Link>` / `tabIndex` + Enter. |
| F-17 | Medium | `features/templates/TemplateEditor.tsx:110-145`; `VariablePanel.tsx` | Tombol editor hanya `onMouseDown` → tidak bisa dengan keyboard. | | Tambah `onClick`. |
| F-18 | Medium | `styles/index.css:55,183-187` | Kontras teks sekunder ≈2,7:1 dan ≈4,2:1. | | ≥65% ink. |
| F-20 | Low | `features/settings/RwAdminsSettingsPage.tsx` | Atur password akun sendiri mencabut semua sesi termasuk yang dipakai. | | Sembunyikan untuk akun sendiri. |
| F-21 | Low | `lib/format.ts`; `finance/labels.ts` | Tanggal memakai zona perangkat/UTC, bukan WIB. | | `timeZone: 'Asia/Jakarta'`. |
| F-22 | Low | `auth/AuthProvider.tsx` | Gangguan jaringan sesaat membuat logout tanpa pesan. | | Bedakan 401 vs jaringan. |
| F-23 | Low | `SignatureSettingsPage.tsx`, `KtpSection.tsx`, `UploadTemplateDialog.tsx` | Input file tidak di-reset; pilih file sama tidak memicu apa pun. | | Reset `value`. |
| F-24 | Low | `VerifyTab.tsx`, `TemplatesPage.tsx`, `RtAdminsPage.tsx`, dll. | `pageSize` tetap tanpa paginasi; data terpotong diam-diam. | | Paginasi / "X dari total". |
| F-25 | Low | `DueFormDialog.tsx`, `TemplateDetailPage.tsx`, `RtAdminsPage.tsx`, `lib/api.ts` | `details[]` 422 tidak dipetakan ke kolom. | | `setError` per path. |
| F-26 | Low | `ComplaintsPage.tsx`, `LettersPage.tsx`, `HouseholdsPage.tsx` | Filter/tab tidak di URL; tanpa sort. | | `useSearchParams`. |
| F-27 | Low | `TemplateEditorPage.tsx`, `RegisterHouseholdPage.tsx`, `Modal.tsx` | Tanpa peringatan perubahan belum disimpan; modal bisa ditutup saat submit. | | `useBlocker`, kunci modal. |
| F-28 | Low | `features/finance/ReportTab.tsx:217,287` | Blok TTD cetak berbunyi "Ketua Kas RW". | | Nama RW terpisah. |
| F-29 | Low | `features/households/HouseholdsPage.tsx:54,122` | NIK lengkap di query URL → tercatat di log proxy. | B-14 | POST / hash. |
| F-30 | Low | `StaffAccountForm.tsx`, `RegisterHouseholdPage.tsx` | Password awal `type="text"`. | | Tersembunyi + tombol tampilkan. |
| F-31 | Low | `finance/shared.tsx`, `Page.tsx`, `SignatureSettingsPage.tsx` | ARIA tidak lengkap (status bulan, radio/tab). | | Role/teks sr-only. |
| F-32 | Low | Regex HP di 5 tempat; `NoteDialog` dobel; file >500 baris | Duplikasi logika. | | Satukan schema; pecah file. |
| F-33 | Low | `dashboard/.gitignore`; `index.html` | `.env.production` tidak di-ignore; Google Fonts pihak ketiga; tanpa CSP/lint. | A-22 | Pola `.env*`; self-host font; CSP. |
| F-34 | Info | `index.html`, `LoginPage.tsx`, `index.css`, `CctvPage.tsx` | Brand "Kabar RW"/merah/Newsreader tidak sesuai `DESIGN.md` (Rewwin, navy, Inter); CCTV "LIVE" demo berkedip. | | Selaraskan dengan desain. |
| F-35 | Info | `components/layout/nav.ts` | Field `demo` tidak dipakai; README tidak sesuai perilaku. | | Hapus/perbarui. |
| F-36 | Info | seluruh `src` | Positif: token akses di memori, cek Origin, Bearer untuk mutasi, tanpa `dangerouslySetInnerHTML`, cetak di-escape. | | Pertahankan. |
| F-37 | Low | `app/router.tsx:74`; `auth/guards.tsx` | `/warga/daftar` terbuka untuk Sekretaris RW/Bendahara RT/Staf, lalu 403 saat simpan. | | Guard pengelola. |

## 5. Rencana perbaikan

### Tahap 0 — sebelum data warga asli (blocker)

| # | Pekerjaan | ID | Pemilik |
|---|---|---|---|
| 1 | Tutup pengambilalihan KK lewat NIK; samakan respons daftar | B-01, B-02 | BE |
| 2 | HTTPS + domain; `COOKIE_SECURE` wajib; release Flutter tanpa default HTTP; cleartext hanya debug | INF-01, A-06, E-01, E-12 | Infra + FE |
| 3 | IP dari proxy tepercaya; batas body di nginx; contoh `nginx.conf` di repo | A-01, A-02, INF-08 | BE + Infra |
| 4 | KTP lewat lampiran surat hanya untuk identity viewer | C-01 / F-01 | BE + Dashboard |
| 5 | Akun seed wajib ganti password; rotasi password server uji; kosongkan kredensial Postman | A-03, A-22 | BE |
| 6 | `CORS_ORIGINS` + `Expose-Headers`; deploy ulang dari commit terbaru | INF-02, INF-03, X-03 | Infra + BE |

### Tahap 1 — integritas data dan dokumen resmi

C-02 (format nomor wajib `{tahun}`), C-03 (penanda gambar), C-04/C-05 (snapshot dokumen), D-01 (snapshot jumlah KK), D-06 (tutup buku), D-07/D-08 (pemisahan tugas Bendahara), B-05 (notifikasi per akun), B-06/B-07 (race approve & anggota), A-04 (reuse refresh token), F-06 (TTD massal), F-10/F-11 (konflik & `version`).

### Tahap 2 — kualitas, UX, dan ketahanan

X-01 test otomatis + INF-05 CI dashboard; E-03–E-08 (bug & alur app warga); E-02 (unduh PWA); F-12/F-13/F-14 (konfirmasi & error state dashboard); C-06/C-07/A-05 (DoS & rate limit); INF-06 (upgrade dependency); X-02 (kontrak error); aksesibilitas E-26, F-15–F-18.

### Tahap 3 — perapian

Sisa Low/Info: dokumentasi, sisa kode demo, brand dashboard, pagination, zona waktu WIB, dan konsolidasi validasi.

## 6. Status temuan laporan sebelumnya (`qa-report-2026-10.md`)

| # lama | Temuan | Status |
|---|---|---|
| 1 | PENDING bisa lihat KTP/ubah data KK pengurus | **Masih ada** (B-01), ditambah penimpaan No. HP |
| 2 | Server uji HTTP | **Masih ada** (INF-01) |
| 3 | Rate limit dari `X-Forwarded-For` | **Masih ada** (A-01) |
| 4 | Seed `rw08-dev-123` tanpa wajib ganti | **Sebagian**: password dari env, `mustChangePassword: false` masih (A-03) |
| 5 | Respons daftar membocorkan NIK/HP | **Masih ada** (B-02) |
| 6a | Reuse refresh token tidak mencabut sesi | **Masih ada** (A-04) |
| 6b | Rate limit di memori | **Masih ada** (A-05) |
| 6c | Body tanpa `Content-Length` | **Masih ada** (A-02) |
| 6d | Approve/reject balapan | **Masih ada** (B-06) |
| 6e | Pengajuan surat tanpa batas | **Masih ada** (C-07) |
| 7 | Resubmit tanpa `files` mempertahankan lampiran | **Selesai** |
| 8 | Preflight CORS tanpa ACAO | **Masih ada** di server (INF-02) |
| FE | Dependency API 8 vulnerability | **Masih ada** (INF-06) |
| Q2 | Pagination surat/pengaduan warga | Belum (C-21) |
| Q3 | Kode error iuran usang di kontrak | Belum (X-02) |
| Q4 | `Retry-After` pada 429 | Belum (X-02) |

## 7. Cakupan

Setiap file di bawah ini dibaca dan dicocokkan dengan pemanggil/pasangannya. Daftar per file lengkap ada di laporan masing-masing area; ringkasannya:

| Area | File | Catatan |
|---|---|---|
| `lib/` | 72 | Semua layar, repository, model, widget, router, network |
| `test/` | 6 | 29 test |
| `android/`, `ios/`, `web/` | 27 / 46 / 7 | Manifest, Gradle, network security, Info.plist, index/manifest; file generate tidak dibaca isinya |
| `api/src` | 192 | 119 route, 14 modul, `lib/*`, middleware |
| `api/prisma` | 24 | Schema, 21 migrasi, seed |
| `api/` lain | scripts, Postman, README, `.env.example`, `package.json`, `next.config.ts` | |
| `dashboard/` | 88 | `src/*` + konfigurasi |
| Root | `.gitlab-ci.yml`, `.gitignore`, `README.md`, `DESIGN.md`, `docs/*` | |

Belum diverifikasi: konfigurasi nginx dan env di server (tidak ada di repo), perilaku popup Safari (F-09), angka kontras dengan alat ukur (E-26, F-18), apakah akun warga uji Postman ada di server, dan pemeriksaan port/path server live.
