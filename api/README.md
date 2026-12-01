# API — Dashboard Pengurus RW 08

Backend REST (`/api/v1`) berbasis **Next.js (route handlers) + Prisma + PostgreSQL**.

## Setup pertama

```bash
cd api
npm install
cp .env.example .env        # isi DATABASE_URL dengan password postgres Anda
npm run keys:generate       # salin hasilnya ke .env
```

Migrasi (database `rw08_tugas` dibuat otomatis bila belum ada) & seed:

```bash
npm run db:migrate -- --name init
npm run db:seed
npm run dev                 # http://localhost:4000/api/v1/health
```

Membuat Admin RW (akun pertama atau pemulihan) langsung dari server — password ditanyakan tanpa ditampilkan:

```bash
npm run admin:create
npm run admin:create -- --name "Budi Santoso" --username budi.rw08 --phone 081234567890
```

Akun hasil seed (password = `SEED_DEFAULT_PASSWORD` di `.env`):
`admin.rw08` (Admin RW), `ketua.rt01`, `sekretaris.rt01`, `bendahara.rt01` (Admin RT 01).

## Endpoint yang sudah ada

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/health` | Cek API & database |
| POST | `/api/v1/auth/login` | `{ identifier, password }` → access token + cookie refresh |
| POST | `/api/v1/auth/refresh` | Rotasi cookie refresh → access token baru |
| POST | `/api/v1/auth/logout` | Cabut sesi |
| POST | `/api/v1/auth/mobile/login` | Aplikasi (mode pengurus): `{ identifier, password, deviceName? }` → `{ accessToken, refreshToken, user }` tanpa cookie. Batas percobaan & audit sama dengan `/auth/login` |
| POST | `/api/v1/auth/mobile/refresh` | `{ refreshToken }` → `{ accessToken, refreshToken }` (dirotasi; token lama dipakai ulang → sesi dicabut, 401) |
| POST | `/api/v1/auth/mobile/logout` | `{ refreshToken }` → 204 |
| GET | `/api/v1/me` | Profil, peran, izin, modul yang tampil, `mustChangePassword`, `household` (KK milik pengurus bila ditautkan, atau `null`) |
| PATCH | `/api/v1/me` | Ubah profil sendiri `{ name, email, theme }` (no. HP & username hanya lewat Admin RW) |
| PUT | `/api/v1/me/password` | `{ currentPassword, newPassword }` — wajib bila `mustChangePassword = true` |
| GET / DELETE | `/api/v1/me/sessions` | Sesi aktif / keluar dari semua perangkat lain |
| DELETE | `/api/v1/me/sessions/:id` | Keluarkan satu sesi |
| POST / DELETE | `/api/v1/me/devices` | Token FCM aplikasi mode pengurus `{ token, platform }` / hapus `{ token }`; terikat ke sesi login |
| GET | `/api/v1/me/notifications?page=&pageSize=` | Kotak notifikasi pengurus; `meta.unread`. `type`: `EMERGENCY_NEW` \| `LETTER_WAITING` \| `COMPLAINT_NEW` \| `DEPOSIT_SUBMITTED` \| `REGISTRATION_NEW` \| `PASSWORD_RESET_REQUEST`; `refId` = id terkait |
| POST | `/api/v1/me/notifications/read` | Tandai dibaca `{ ids? }` (tanpa ids = semua) |
| GET / PUT | `/api/v1/users/:id/household` | Ketua RW: KK yang ditautkan ke akun pengurus / `{ householdId \| null }` (409 `HOUSEHOLD_LINKED` bila KK sudah dipakai akun lain) |
| GET | `/api/v1/me/activity?page=&pageSize=` | Log aktivitas pengurus terbaru + nama pelaku (`actor`). Ketua/Admin RW: semua pengurus (`meta.all = true`); lainnya: aktivitas sendiri |
| GET / PUT / DELETE | `/api/v1/me/signature` | Tanda tangan: PUT multipart `file` (PNG ≤ 1 MB) atau JSON `{ dataUrl }` hasil kanvas |
| GET | `/api/v1/me/signature/image` | Gambar tanda tangan sendiri |
| GET / PATCH | `/api/v1/settings/profile` | Profil RW (nama, kelurahan, kecamatan, kota/kabupaten, alamat, kontak) + pratinjau kop surat *(RW)* |
| GET / PUT | `/api/v1/settings/profile/logo` | Logo RW (JPG/PNG ≤ 1 MB); GET untuk semua pengurus, PUT *(RW)* |
| GET / PUT | `/api/v1/settings/signature` | Format nomor surat + contoh *(RW)* |
| GET / PUT | `/api/v1/settings/signature/stamp` | Cap RW (PNG ≤ 1 MB) *(RW)* |
| PUT | `/api/v1/settings/signature/size` | `{ signatureHeightCm?, stampSizeCm?, signatureOffsetXCm?, signatureOffsetYCm?, stampOffsetXCm?, stampOffsetYCm? }` ukuran TTD RT & RW (1–4 cm, lebar maks. = tinggi × 2,8) dan cap RW (1,5–5 cm), serta geser dari titik penanda (−3 s.d. 3 cm, + kanan/bawah). TTD & cap melayang di dokumen (tidak menggeser teks); GET `/settings/signature` memuat nilai & `sizeLimits`. Berlaku untuk dokumen yang dibuat setelahnya *(RW)* |
| GET | `/api/v1/rw-admins?q=&active=&page=&pageSize=` | Daftar Admin RW *(RW)* |
| POST | `/api/v1/rw-admins` | Buat Admin RW `{ name, username, phone, email?, position?, password }` *(RW)* |
| GET | `/api/v1/rw-admins/:id` | Detail *(RW)* |
| PATCH | `/api/v1/rw-admins/:id` | Ubah `name, username, phone, email, position, active` *(RW)* |
| DELETE | `/api/v1/rw-admins/:id` | Hapus (soft delete), semua sesi dicabut *(RW)* |
| PUT | `/api/v1/rw-admins/:id/password` | Atur password baru, semua sesi dicabut *(RW)* |

**Jabatan pengurus RW** (`position` akun Admin RW) menentukan menu & endpoint yang boleh dipakai:
`KETUA` (Ketua RW) atau tanpa jabatan (admin) = akses penuh; `SEKRETARIS` (Sekretaris RW) = surat (periksa kelengkapan & sahkan a.n. Ketua RW),
pengumuman RW, data warga semua RT tanpa NIK lengkap & foto KTP; `BENDAHARA` (Bendahara / Admin keuangan RW) = keuangan & billing RT → RW.
Endpoint di luar tugasnya dijawab 403. Pengaturan RW, akun Admin RW, template surat, dan pengurus RT khusus Ketua RW / admin.
Harus selalu ada minimal satu akun berakses penuh yang aktif (`LAST_RW_ADMIN`), dan hanya satu Ketua RW aktif (`KETUA_RW_EXISTS`).
| GET | `/api/v1/rts` | Daftar RT + pengurus aktif (Admin RT: hanya RT sendiri) |
| GET | `/api/v1/rts/:id/permissions` | `limit` (batas izin dari RW) + izin jabatan Sekretaris/Bendahara *(RW, Ketua RT)* |
| PUT | `/api/v1/rts/:id/permissions` | `{ limit? (khusus RW), SEKRETARIS?, BENDAHARA? }`, langsung berlaku *(RW, Ketua RT)* |
| GET | `/api/v1/rt-admins?rtId=&position=&q=&active=&page=&pageSize=` | Daftar pengurus RT *(RW; Ketua RT: RT sendiri)* |
| POST | `/api/v1/rt-admins` | Buat pengurus `{ rtId, position, name, username, phone, email?, password }`; staf: `position: "STAF", title, permissions[]` *(RW, Ketua RT)* |
| GET | `/api/v1/rt-admins/:id` | Detail *(RW, Ketua RT)* |
| PATCH | `/api/v1/rt-admins/:id` | Ubah `name, username, phone, email, active`; staf: juga `title, permissions` *(RW, Ketua RT)* |
| DELETE | `/api/v1/rt-admins/:id` | Hapus (soft delete), sesi & TTD dinonaktifkan *(RW, Ketua RT)* |
| PUT | `/api/v1/rt-admins/:id/password` | Atur password baru, semua sesi dicabut *(RW, Ketua RT)* |
| POST | `/api/v1/rt-admins/:id/replace` | Ganti pengurus: akun lama nonaktif, akun baru dibuat (staf: jabatan & izin ikut) *(RW, Ketua RT)* |

Pengurus RT: Ketua, Sekretaris, Bendahara (satu akun aktif per jabatan) dan **Staf** dengan jabatan bebas (mis. Wakil Ketua, maks. 20 aktif per RT).
Ketua RT mengelola pengurus RT-nya sendiri, kecuali akun Ketua (wewenang Admin RW). Izin efektif selalu dibatasi `limit` dari Admin RW:
Ketua = semua izin dalam batas; Sekretaris/Bendahara = matriks jabatan ∩ batas; Staf = izin per akun ∩ batas. Kelola data warga tetap khusus Ketua & Sekretaris.

### Template surat — Admin RW

Penanda ditulis `[nama_variabel]` (huruf kecil, angka, garis bawah). Variabel standar
(`GET /letter-templates/variables`) terisi otomatis; variabel lain menjadi isian yang diisi warga.

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/letter-templates?q=&active=&source=&page=&pageSize=` | Daftar template |
| GET | `/api/v1/letter-templates/variables` | Variabel standar (panel editor) |
| POST | `/api/v1/letter-templates/upload` | Unggah .docx (multipart: `file`, `name`, `flow`, `description?`) |
| POST | `/api/v1/letter-templates` | Buat dari editor `{ name, flow, htmlBody, description? }` (HTML dibersihkan) |
| GET / PATCH / DELETE | `/api/v1/letter-templates/:id` | Detail / ubah `name, description, flow, active, htmlBody, fields` / hapus (soft) |
| PUT | `/api/v1/letter-templates/:id/file` | Ganti file .docx |
| POST | `/api/v1/letter-templates/:id/duplicate` | Salinan (dibuat nonaktif) |
| GET | `/api/v1/letter-templates/:id/download` | Unduh .docx |
| GET | `/api/v1/letter-templates/:id/preview` | .docx terisi data contoh |

### Permohonan & TTD Surat — pengurus

Alur: `WAIT_RT` → TTD RT → `WAIT_RW` → (Sekretaris RW memeriksa kelengkapan) → TTD RW → `SIGNED`. Revisi mundur satu langkah (RT → warga, RW → RT), tolak & revisi wajib catatan.
Alur "RW saja" mulai di `WAIT_RW`; alur "RT saja" final setelah TTD RT. Aksi mengirim `version` dari detail (409 bila surat sudah berubah).
TTD RT: pengurus RT dengan izin "TTD surat". TTD RW: Ketua RW, atau Sekretaris RW atas nama Ketua RW saat Ketua berhalangan
(`rwSigned.onBehalf`; variabel template `[jabatan_ttd_rw]` tercetak "a.n. Ketua RW 08, Sekretaris"). Keduanya wajib punya tanda tangan aktif.
Pemeriksaan kelengkapan di tahap RW tidak menghalangi TTD; revisi RW → RT menghapus tanda periksa.

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/letters?status=&mine=true&rtId=&q=&page=&pageSize=` | Daftar surat; `meta.waitingForMe` = jumlah menunggu saya |
| GET | `/api/v1/letters/:id` | Detail: isian, lampiran, riwayat, status TTD, `rwChecked`, `canSign/canRevise/canReject/canCheck` |
| GET | `/api/v1/letters/:id/preview` | Surat terisi data (PDF bila LibreOffice ada, .docx bila belum) |
| POST | `/api/v1/letters/:id/sign` | `{ version }` — TTD sesuai tahap; final → nomor surat + dokumen + QR |
| POST | `/api/v1/letters/:id/check` | `{ version }` — tahap RW: tandai kelengkapan sudah diperiksa (Sekretaris RW) |
| POST | `/api/v1/letters/:id/revise` · `/reject` | `{ version, note }` |
| POST | `/api/v1/letters/sign` | TTD massal Admin RW `{ ids: [...] }` |
| GET | `/api/v1/letters/:id/document` | Dokumen final |
| POST | `/api/v1/letters/:id/document/regenerate` | Buat ulang dokumen (mis. setelah LibreOffice dipasang) *(RW)* |
| GET | `/api/v1/letters/:id/attachments/:key` | Lampiran (`ktp` = foto KTP warga, diaudit) |
| GET | `/api/v1/verify/:kode` | **Publik** (dari QR): keabsahan surat, tanpa data pribadi |
| GET | `/api/v1/letters/:id/source` | PDF asli warga (alur EXTERNAL_PDF) |

### TTD dokumen PDF eksternal (Disdukcapil dkk.)

Warga mengunggah form PDF (sudah diisi), memilih penandatangan (`RT_RW` / `RT_ONLY` / `RW_ONLY`), lalu RT/RW menandatangani seperti surat biasa (TTD tersimpan). Dokumen final = PDF sumber + gambar TTD (+ cap RW bila ada) + QR verifikasi di halaman terakhir. Bukan pengganti e-materai.

| Metode | Endpoint | Keterangan |
|---|---|---|
| POST | `/api/v1/warga/letters/external` | Multipart: `flow`, `file` (PDF ≤ 10 MB), `note?` |
| PUT | `/api/v1/warga/letters/:id/external` | Ajukan ulang (revisi): `file?`, `note?` |
| GET | `/api/v1/warga/letters/:id/source` | Unduh PDF asli yang diunggah |

PDF dibuat dengan LibreOffice (`soffice`, lokasi standar atau `LIBREOFFICE_PATH`). Tanpa LibreOffice, dokumen tersimpan sebagai .docx. Alur EXTERNAL_PDF memakai `pdf-lib` (tanpa LibreOffice).

### Pengaduan — pengurus

Alur: `NEW` (Baru) → `IN_PROGRESS` (Diproses) → `DONE` (Selesai) / `REJECTED` (Ditolak); selesai/tolak boleh langsung dari Baru.
Ditangani pengurus RT terlapor yang punya izin "Tanggapi pengaduan" (bawaan: Ketua & Sekretaris). Admin RW hanya melihat (aksi → 403).
Aksi mengirim `version` dari detail (409 bila pengaduan sudah berubah).

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/complaints?status=&type=&category=&rtId=&q=&page=&pageSize=` | Daftar; `meta.counts` = jumlah per status. `type` = `CRITIQUE` \| `SUGGESTION` \| `REPORT` (+ `typeLabel`) |
| GET | `/api/v1/complaints/:id` | Detail: isi, lokasi, kontak pelapor, foto, riwayat, `canProcess/canResolve/canReject` |
| POST | `/api/v1/complaints/:id/process` | `{ version, note? }` — Baru → Diproses |
| POST | `/api/v1/complaints/:id/resolve` | Multipart: `version`, `note` (wajib), `files` (foto bukti opsional, maks. 3 JPG/PNG ≤ 5 MB) |
| POST | `/api/v1/complaints/:id/reject` | `{ version, note }` — alasan wajib |
| GET | `/api/v1/complaints/:id/photos/:photo` | Foto pelapor / bukti penanganan |

Kategori tetap: `FACILITY` Fasilitas umum, `CLEANLINESS` Kebersihan, `DRAINAGE` Drainase, `SECURITY` Keamanan, `ORDER` Ketertiban, `OTHER` Lainnya.

### Pengumuman — pengurus

Admin RW mengirim ke semua RT atau RT terpilih; pengurus RT dengan izin "Kirim pengumuman RT" hanya ke RT-nya sendiri.
Admin RT melihat pengumuman RT-nya dan pengumuman RW yang ditujukan ke RT-nya. Judul, isi & gambar bisa diubah pembuatnya (penerima tetap);
Admin RW juga boleh menurunkan pengumuman RT.

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/announcements?from=RW\|RT&rtId=&category=&q=&page=&pageSize=` | Daftar + jumlah KK yang sudah membaca; `meta.canSend` |
| GET | `/api/v1/announcements/reach?targetAll=true` · `?rtIds=id1,id2` | Perkiraan jumlah KK penerima |
| POST | `/api/v1/announcements` | Multipart: `title`, `body`, `category` (`GENERAL` \| `EVENT` \| `ENVIRONMENT` \| `ADMINISTRATION` \| `SECURITY`, bawaan `GENERAL`), `targetAll` / `rtIds`, `file` (gambar opsional JPG/PNG ≤ 5 MB) |
| GET | `/api/v1/announcements/:id` | Detail |
| PATCH | `/api/v1/announcements/:id` | Multipart: `version`, `title?`, `body?`, `category?`, `removeImage`, `file` (gambar pengganti) |
| DELETE | `/api/v1/announcements/:id` | Hapus (pembuat) / turunkan (Admin RW) |
| GET | `/api/v1/announcements/:id/image` | Gambar pengumuman |

### Keuangan RW & billing RT → RW

Alur billing: **Admin RW** membuat iuran setoran (generate billing) → **pengurus RT** melihat tagihan & mengirim pembayaran
beserta bukti → **Admin RW** memverifikasi → lunas & masuk kas RW. Admin RW juga bisa mencatat setoran yang diterima langsung.
Pengurus RT hanya mengakses tagihan RT-nya lewat izin **"Bayar tagihan RW"** (`billing.pay_rt`, bawaan Ketua & Bendahara);
kas, laporan, dan iuran setoran khusus Admin RW (pengurus RT dijawab 403). Aplikasi warga tidak punya fitur keuangan.
Satu **kas RW** berisi pemasukan & pengeluaran dengan bukti, tutup buku bulanan (berurutan; bulan yang ditutup terkunci), dan laporan.

**Iuran setoran RT** = iuran yang disetor setiap RT ke kas RW: jadwal `MONTHLY` / `YEARLY` / `ONCE` (sekali bayar dengan batas waktu),
dengan dasar hitung (`basis`) yang berlaku mulai bulan tertentu:
- `PER_HOUSEHOLD` — rincian item per KK (`components: [{ label, amount }]`, mis. Keamanan + Kebersihan + Operasional); tagihan RT =
  jumlah item × jumlah KK aktif RT pada bulan acuan (KK yang diakui, terdaftar s.d. bulan itu, dan belum pindah sebelum bulan itu).
  Nominal item bisa berbeda per RT: `rtAmounts: [{ rtId, amount }]` di dalam item (RT yang tidak dicantumkan memakai `amount` bawaan;
  Rp 0 = item tidak ditagih di RT itu). Response nominal memuat `perRt` (nominal per KK tiap RT, kosong bila semua RT sama);
  tagihan RT memuat `breakdown` (rincian item yang berlaku untuk RT itu).
  Item tagihan memuat `households` & `perHousehold`; jumlah KK dicatat saat lunas sehingga tagihan lunas tidak berubah.
- `PER_RT` (bawaan) — nominal tetap per RT (`amounts: [{ rtId, amount }]`; RT yang tidak dicantumkan tidak ditagih).
Kunci periode tagihan: bulanan `YYYY-MM`, tahunan `YYYY`, sekali bayar `ONCE`. Status: `PAID`, `PENDING` (menunggu verifikasi),
`OVERDUE` (lewat jatuh tempo), `UNPAID`, `FUTURE`, `NOT_BILLED`. Status setoran: `PENDING` (dikirim RT), `RECORDED` (lunas),
`REJECTED` (ditolak RW, alasan di `reviewNote`), `CANCELLED` (dibatalkan RT), `VOID` (dibatalkan RW setelah lunas).
Setoran yang lunas menjadi pemasukan kas RW (sumber `DEPOSIT`): tanggal terima untuk yang dicatat RW, tanggal verifikasi untuk kiriman RT.

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET / PUT | `/api/v1/finance/settings` | Kas RW: awal pembukuan & saldo awal `{ billingStart?, openingBalance? }` (terkunci setelah ada tutup buku) dan rekening tujuan setoran RT `{ bankName?, accountNumber?, accountName?, paymentNote? }` |
| GET / POST | `/api/v1/finance/dues` | Daftar iuran setoran + ringkasan periode berjalan; buat `{ name, description?, schedule, startPeriod, endPeriod?, dueDay? (MONTHLY/YEARLY), dueMonth? (YEARLY), dueDate? (ONCE), basis?: PER_HOUSEHOLD\|PER_RT, components? (per KK) \| amounts? (per RT) }`; ringkasan memuat `billedAmount` periode berjalan |
| GET / PATCH / DELETE | `/api/v1/finance/dues/:id` | Detail, riwayat nominal & `currentBilling` (tagihan periode berjalan per RT, jumlah KK); ubah `{ version, name?, description?, endPeriod?, dueDay?, dueDate? }`; hapus bila belum ada setoran |
| POST | `/api/v1/finance/dues/:id/rates` | Nominal baru `{ effectiveFrom, components }` (per KK) atau `{ effectiveFrom, amounts }` (per RT) (mulai bulan ini/berikutnya; sekali bayar: ganti selama belum disetor) |
| DELETE | `/api/v1/finance/dues/:id/rates/:rateId` | Hapus nominal yang belum berlaku |
| GET | `/api/v1/finance/dues/:id/status?year=` | Status per RT (bulanan Jan–Des tahun `year`, bawaan tahun berjalan; tahunan 5 tahun; sekali bayar 1), tunggakan semua tahun, `otherArrears` (tunggakan di luar tahun yang ditampilkan + `years`) & `paidTotal` (total lunas RT untuk iuran ini); `meta.year` / `meta.firstYear` untuk pilihan tahun |
| GET | `/api/v1/finance/rts/:id/bills` | Tagihan satu RT: yang bisa dicatat (s.d. 11 bulan di muka), tunggakan, riwayat setoran |
| GET / POST | `/api/v1/finance/deposits?rtId=&dueId=&status=` | Riwayat setoran (`status=PENDING` = antrean verifikasi, `meta.pending`); catat setoran (multipart: `rtId`, `items` JSON `[{ dueId, period }]`, `paidAt`, `method` CASH\|TRANSFER, `note`?, `file` bukti opsional JPG/PNG/PDF ≤ 5 MB) |
| GET | `/api/v1/finance/deposits/:id` | Detail setoran (`SET-000001`) |
| POST | `/api/v1/finance/deposits/:id/approve` · `/reject` | Verifikasi kiriman RT `{ version }` / `{ version, note }` — disetujui: lunas & masuk kas RW |
| POST | `/api/v1/finance/deposits/:id/void` | Batalkan `{ version, note }` — tagihan kembali belum lunas, pemasukan kas dihapus |
| GET | `/api/v1/finance/deposits/:id/proof` | Bukti setoran |
| GET / POST | `/api/v1/finance/transactions` | Kas per bulan; tambah (multipart: `type`, `amount`, `description`, `date`, `file` bukti opsional) |
| PATCH / DELETE | `/api/v1/finance/transactions/:id` | Ubah/hapus transaksi manual di bulan yang belum ditutup (transaksi setoran dibatalkan lewat setorannya) |
| GET | `/api/v1/finance/transactions/:id/proof` | Bukti transaksi |
| GET | `/api/v1/finance/summary` | Saldo, bulan ini, arus kas 6 bulan, ringkasan tunggakan setoran RT |
| GET | `/api/v1/finance/reports?year=` | Laporan per bulan + status tutup buku |
| POST | `/api/v1/finance/reports/:period/close` · `/reopen` | Tutup buku / buka kembali bulan terakhir |
| GET | `/api/v1/finance/reports/export?from=YYYY-MM&to=YYYY-MM` | Excel: ringkasan bulanan + transaksi |
| GET | `/api/v1/finance/rt-bills` | *(Pengurus RT)* Tagihan dari RW untuk RT-nya: per iuran (periode berjalan, yang bisa dibayar, tunggakan), total, riwayat setoran, rekening tujuan (`payTo`) |
| GET / POST | `/api/v1/finance/rt-deposits?status=` | *(Pengurus RT)* Riwayat setoran RT-nya; kirim pembayaran (multipart: `items` JSON `[{ dueId, period }]`, `paidAt`, `method` CASH\|TRANSFER, `note`?, `file` bukti — wajib untuk transfer). Maks. 10 per jam |
| DELETE | `/api/v1/finance/rt-deposits/:id` | *(Pengurus RT)* Batalkan kiriman yang belum diverifikasi |
| GET | `/api/v1/finance/rt-deposits/:id/proof` | *(Pengurus RT)* Bukti setoran RT-nya |

### Data Warga — pengurus

*Pengelola* = Ketua RW (semua RT) serta Ketua/Sekretaris RT (RT sendiri). Sekretaris RW, Bendahara & staf hanya melihat (tanpa NIK lengkap & foto KTP).
Data KK berasal dari pengurus (input manual / import) atau dari pendaftaran di aplikasi warga yang menunggu persetujuan.
NIK kepala keluarga = kunci: pendaftaran dengan NIK yang sudah ada di data pengurus dihubungkan ke data tersebut.

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/households?rtId=&q=&status=&complete=&activated=&registration=&page=&pageSize=` | Daftar KK yang diakui warga (NIK tersamar). `q` = nama / no. rumah / NIK lengkap; `activated` = `true`/`false` (sudah/belum punya akun); `registration=PENDING` = pendaftaran aplikasi yang menunggu persetujuan |
| POST | `/api/v1/households` | Siapkan KK `{ rtId (wajib untuk RW), nik, headName, kkNumber?, houseNo?, street?, members?, phone? + password? }`. Tanpa `phone`/`password` warga mendaftar sendiri di aplikasi (dihubungkan lewat NIK); bila diisi, akun langsung dibuat & password wajib diganti. `members` tanpa NIK `[{ name, relation, dob? }]`, urutan anak = urutan array *(Pengelola)* |
| POST | `/api/v1/households/import` | Import Excel/CSV (multipart `file` ≤ 5 MB, `commit=true` untuk menyimpan; tanpa itu = pratinjau). Kolom: RT (wajib untuk RW), NIK Kepala Keluarga, Nama Kepala Keluarga, No. KK, No. Rumah, Jalan / Gang. NIK yang sudah ada dilewati; bila ada baris bermasalah tidak ada yang disimpan. Maks. 2.000 baris *(Pengelola)* |
| GET | `/api/v1/households/import/template` | Template Excel (kolom NIK/No. KK berformat Teks) *(Pengelola)* |
| GET | `/api/v1/households/:id` | Detail + status kelengkapan; anggota `CHILD` punya `childNo` (anak ke-n); `account` = null bila belum daftar aplikasi, `account.approval` = `PENDING\|APPROVED\|REJECTED`; `registeredVia` = `STAFF\|SELF` |
| POST | `/api/v1/households/:id/approve` | Setujui pendaftaran aplikasi; warga mendapat notifikasi *(Pengelola)* |
| POST | `/api/v1/households/:id/reject` | Tolak pendaftaran `{ reason }`; sesi dicabut, alasan tampil saat login, warga boleh daftar ulang *(Pengelola)* |
| GET | `/api/v1/households/:id/identity` | NIK & No. KK lengkap — tercatat di audit log *(RW, K/S)* |
| PATCH | `/api/v1/households/:id` | Ubah data KK, termasuk nama & no. HP. `nik` hanya bisa dibetulkan selama belum ada akun aplikasi (`NIK_LOCKED`) *(Pengelola)* |
| PUT | `/api/v1/households/:id/members` | Ganti daftar anggota keluarga (tanpa NIK) *(Pengelola)* |
| GET / PUT | `/api/v1/households/:id/ktp` | Lihat (*RW, K/S*, diaudit) / unggah foto KTP (multipart `file`) *(Pengelola)* |
| PUT | `/api/v1/households/:id/account/password` | Reset password akun warga; wajib diganti lagi *(Pengelola)* |
| DELETE | `/api/v1/households/:id/account` | Lepas akun aplikasi (akun, sesi & perangkat dihapus, No. HP dikosongkan) — mis. dibuat orang yang salah / ganti nomor; warga bisa daftar ulang *(Pengelola)* |
| POST | `/api/v1/households/:id/move` | Tandai pindah `{ movedAt?, note }` — diarsipkan, akun nonaktif *(Pengelola)* |
| DELETE | `/api/v1/households/:id` | Hapus data salah input (soft delete) *(Pengelola)* |
| GET | `/api/v1/households/password-requests?status=PENDING` | Permintaan "lupa password" dari aplikasi warga (RT sendiri; RW semua) |
| POST | `/api/v1/households/password-requests/:id/dismiss` | Abaikan permintaan *(Pengelola)*; reset lewat `PUT /households/:id/account/password` menyelesaikannya otomatis |

### Aplikasi warga

Token warga terpisah dari token pengurus. Refresh token dikirim di body (bukan cookie).
Selama `mustChangePassword = true`, hanya `GET /warga/me` dan `PUT /warga/me/password` yang bisa diakses.

Daftar dari aplikasi: nama, NIK & No. HP kepala keluarga, pilih RT, password → langsung login (tidak wajib ganti password)
dengan `approval = PENDING` sampai disetujui Admin RW / Ketua / Sekretaris RT. Selama menunggu hanya profil, ganti password,
lengkapi data KK & anggota, foto KTP, beranda, notifikasi, dan perangkat yang bisa diakses; endpoint lain → `403 VERIFICATION_PENDING`.
Ditolak → login `403 REGISTRATION_REJECTED` beserta alasannya; boleh daftar ulang (isian lama dari pendaftaran yang ditolak —
data KK, anggota, sewa, foto KTP, notifikasi — dihapus; data dari pengurus tidak). NIK yang sudah ada di data pengurus
(tanpa akun) dihubungkan ke data itu (RT harus sama, `NIK_RT_MISMATCH`); NIK yang sudah punya akun → `409 ALREADY_REGISTERED`.
Pendaftar yang dihubungkan ke data pengurus belum terbukti pemilik KK, jadi sampai disetujui `householdLocked = true`
(di `/warga/me` & `registration` pada `/warga/home`): data KK & foto KTP tertutup (`/warga/household*` → `403 VERIFICATION_PENDING`,
`household` di `/warga/me` = `null`), kotak notifikasi kosong, dan push belum dikirim. Token perangkat tetap boleh didaftarkan.

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/warga/auth/rts` | **Publik.** Info RW + daftar RT untuk pilihan saat daftar |
| POST | `/api/v1/warga/auth/register` | **Publik.** `{ headName, nik, phone, rtId, password }` → token (sama seperti login) + `approval: PENDING`. `409 PHONE_REGISTERED` bila nomor dipakai akun lain. Maks. 5 per jam per IP |
| POST | `/api/v1/warga/auth/login` | `{ identifier, password }` — `identifier` = No. HP atau NIK kepala keluarga (field lama `phone` tetap diterima) → token + `mustChangePassword` + `approval` |
| POST | `/api/v1/warga/auth/refresh` | `{ refreshToken }` → pasangan token baru (rotasi) |
| POST | `/api/v1/warga/auth/logout` | `{ refreshToken }` |
| GET | `/api/v1/warga/me` | Status akun (`approval`, `householdLocked`) + data KK sendiri (`null` selama `householdLocked`) |
| PUT | `/api/v1/warga/me/password` | `{ currentPassword, newPassword }` |
| PATCH | `/api/v1/warga/household` | Lengkapi `kkNumber, headDob, job, houseNo, street, residenceStatus, rental` |
| PUT | `/api/v1/warga/household/members` | Isi anggota keluarga |
| GET / PUT | `/api/v1/warga/household/ktp` | Lihat / unggah foto KTP sendiri |
| GET | `/api/v1/warga/letter-templates` | Jenis surat yang bisa diajukan (template aktif) + isian yang harus diisi |
| GET / POST | `/api/v1/warga/letters` | Surat saya / ajukan (multipart: `templateId`, `data` JSON, `files` ≤ 3 JPG/PNG/PDF ≤ 5 MB). Data KK wajib lengkap |
| GET / PUT | `/api/v1/warga/letters/:id` | Detail + catatan revisi / perbaiki & ajukan ulang saat `REVISION_CITIZEN` |
| GET | `/api/v1/warga/letters/:id/document` | Unduh surat yang sudah selesai |
| GET | `/api/v1/warga/complaints/categories` | Kategori laporan (`data`) & jenis masukan (`types`) |
| GET / POST | `/api/v1/warga/complaints?type=` | Masukan saya / kirim (multipart: `type` `CRITIQUE`\|`SUGGESTION`\|`REPORT` bawaan `REPORT`, `category` wajib untuk laporan, `title`, `description`, `location` opsional, `files` ≤ 3 JPG/PNG ≤ 5 MB). Maks. 10 per jam. Kritik/saran disimpan berkategori `OTHER`, langsung ditanggapi (tanpa "diproses"), `statusLabel` "Ditanggapi". Kode lama `DRAINAGE`/`ORDER` masih diterima sementara → `INFRASTRUCTURE`/`ENVIRONMENT` |
| GET | `/api/v1/warga/complaints/:id` | Status & tanggapan pengurus |
| GET | `/api/v1/warga/complaints/:id/photos/:photo` | Foto sendiri / foto bukti penanganan |
| GET | `/api/v1/warga/announcements?category=&page=&pageSize=` | Pengumuman untuk RT keluarga ini (+ `category`, `categoryLabel`); `meta.unread` = belum dibaca (sesuai filter) |
| GET | `/api/v1/warga/announcements/:id` | Detail (sekaligus ditandai sudah dibaca) |
| GET | `/api/v1/warga/announcements/:id/image` | Gambar pengumuman |
| GET | `/api/v1/warga/home` | Ringkasan beranda: status pendaftaran, kelengkapan data KK, surat, pengaduan, pengumuman & notifikasi belum dibaca (selama `PENDING` bagian fitur bernilai `null`) |
| GET | `/api/v1/warga/rt` | Info RT/RW & kontak pengurus RT aktif (nama, jabatan, No. HP, tautan WhatsApp) |
| GET | `/api/v1/warga/notifications?page=&pageSize=` | Kotak notifikasi; `meta.unread` = belum dibaca |
| POST | `/api/v1/warga/notifications/read` | Tandai dibaca `{ ids? }` (tanpa ids = semua) |
| GET / POST | `/api/v1/warga/emergencies?status=&page=&pageSize=` | Peringatan darurat se-RW (aktif di atas, `mine` = milik keluarga ini, `meta.active`) / kirim `{ category, message? }` — lihat "Tombol darurat" |
| GET | `/api/v1/warga/emergencies/:id` | Detail peringatan (dibuka dari notifikasi `EMERGENCY`, `refId`) |
| POST | `/api/v1/warga/emergencies/:id/cancel` | Pengirim membatalkan; warga lain diberi tahu "Dibatalkan" |
| POST / DELETE | `/api/v1/warga/devices` | Daftar / hapus token FCM `{ token, platform: ANDROID\|IOS\|WEB }` |
| POST | `/api/v1/warga/auth/forgot-password` | **Publik.** `{ phone }` → permintaan reset diteruskan ke pengurus RT (respons selalu sama) |

Notifikasi otomatis untuk warga: pendaftaran disetujui, surat selesai/perlu diperbaiki/ditolak, pengaduan diproses/selesai/ditolak, pengumuman baru, peringatan darurat.
Push dikirim lewat Firebase Cloud Messaging bila `FCM_*` diisi di `.env`;
tanpa itu notifikasi tetap tersimpan di kotak notifikasi. Perangkat terikat ke sesi login (logout/reset password → berhenti menerima push).
Dokumentasi lengkap untuk pengembang aplikasi mobile dibagikan terpisah (berkas .docx).

### Notifikasi pengurus

Push (FCM) ke aplikasi mode pengurus + kotak notifikasi `/me/notifications`. Payload `data`: `{ type, refId }`.

| `type` | Kapan | Penerima |
|---|---|---|
| `EMERGENCY_NEW` | Warga menekan tombol darurat | Semua pengurus (push prioritas tinggi, kanal Android `darurat`) |
| `REGISTRATION_NEW` | Warga mendaftar dari aplikasi | Ketua & Sekretaris RT terkait, Ketua RW |
| `COMPLAINT_NEW` | Pengaduan baru | Pengurus RT terkait dengan izin "Tanggapi pengaduan" |
| `LETTER_WAITING` | Surat masuk / selesai TTD RT / dikembalikan RW ke RT | `WAIT_RT`: pengurus RT ber-izin TTD; `WAIT_RW`: Ketua & Sekretaris RW |
| `DEPOSIT_SUBMITTED` | RT mengirim setoran | Ketua & Bendahara RW |
| `PASSWORD_RESET_REQUEST` | Warga meminta reset password (lupa password) | Ketua & Sekretaris RT terkait, Ketua RW (`refId` = id KK) |

Pengurus yang juga warga: Ketua RW menautkan akun pengurus ke KK-nya (`PUT /users/:id/household`). Pengurus itu tidak bisa
memproses surat, pengaduan, atau pendaftaran dari KK-nya sendiri (`403 CONFLICT_OF_INTEREST`).

### Tombol darurat

Kategori: `HEALTH` (butuh bantuan kesehatan), `FIRE` (kebakaran), `THEFT` (ada maling), `OTHER` (tulis sendiri — `message` wajib, maks. 200).
Hanya akun warga yang sudah disetujui RT. Satu peringatan aktif per KK (`409 EMERGENCY_ACTIVE`, `details.id` = yang aktif); maks. 3 peringatan terkirim per jam per akun (permintaan yang gagal tidak dihitung).
Peringatan langsung dikirim ke semua warga se-RW (kecuali pengirim) sebagai notifikasi `EMERGENCY`, berisi kategori/pesan + nama & alamat pengirim.
Push darurat memakai kanal Android `darurat` dengan suara (aplikasi perlu membuat kanal ini) dan prioritas tinggi di iOS.
Status: `ACTIVE` → `HANDLING` (opsional, "Saya tangani") → `RESOLVED` (selesai), atau `CANCELLED` (dibatalkan pengirim); penutupan juga diberitahukan ke semua warga.
Filter `status=ACTIVE` memuat semua yang masih terbuka (`ACTIVE` + `HANDLING`); `meta.active` = jumlah yang terbuka. `handledBy` = `{ name, title, phone }` penangan (No. HP hanya untuk satpam).
Push darurat baru masuk ke semua pengurus dan **satpam yang sedang bertugas** (satpam di luar jadwal tidak menerima).

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/v1/emergencies?status=&rtId=&page=&pageSize=` | Pengurus & satpam (modul `emergencies`): daftar peringatan (terbuka di atas, `meta.active`); `canHandle`, `canResolve` & `sender.phone` per baris. Satpam melihat semua RT |
| POST | `/api/v1/emergencies` | Pengurus (semua jabatan) menekan tombol darurat tanpa akun warga: `{ category, message?, location }` — `location` wajib (3–200). Nama, jabatan & No. HP pengurus ikut dikirim ke warga. Satu aktif per pengurus (409), maks. 3 terkirim per jam |
| POST | `/api/v1/emergencies/:id/cancel` | Pengurus pengirim membatalkan kirimannya |
| GET | `/api/v1/emergencies/:id` | Detail |
| POST | `/api/v1/emergencies/:id/handle` | "Saya tangani": `ACTIVE` → `HANDLING`. `409 EMERGENCY_HANDLED` bila sudah ditangani orang lain. Pengirim diberi tahu (warga: notifikasi `EMERGENCY`; pengurus/satpam: `EMERGENCY_HANDLING`) |
| POST | `/api/v1/emergencies/:id/resolve` | `{ note? }` — tandai selesai (dari `ACTIVE`/`HANDLING`). Satpam wajib mengisi `note` |

Yang boleh menangani & menutup: pengurus RW, pengurus RT tempat kejadian, pengirimnya, dan **satpam yang sedang bertugas** (semua RT). Satpam di luar jadwal → `403`.

### Keamanan: satpam & jadwal jaga

Akun satpam (`role: SECURITY`) adalah pekerja keamanan, bukan warga: tanpa RT/KK, masuk **hanya lewat aplikasi** (`/auth/mobile/login`, identifier = No. HP; `/auth/login` dashboard → `403 APP_ONLY_ACCOUNT`).
Satpam hanya bisa memanggil `/me`, `/auth`, `/emergencies/*`, dan `/security/*` (yang diizinkan per endpoint); `me.modules = ["emergencies"]`.
PIC Keamanan RW = akun RW dengan `position: KEAMANAN` (modul `security`, `emergencies`, `settings`). Ketua RW / admin penuh juga bisa mengelola.
Jadwal dinamis: satu tugas = satu satpam, `startsAt`–`endsAt` (ISO, boleh lewat tengah malam, maks. 24 jam), wilayah `allRts` atau `rtIds`. Satu satpam tidak boleh punya dua tugas yang beririsan (`409 GUARD_SHIFT_OVERLAP`). Tugas yang sudah selesai tidak bisa diubah/dihapus (`422 SHIFT_ENDED`).
Satpam menerima notifikasi `SHIFT_ASSIGNED` saat jadwalnya ditambah, diubah, atau dibatalkan.

| Metode | Endpoint | Keterangan |
|---|---|---|
| GET / POST | `/api/v1/security/guards` | PIC / Ketua RW: daftar akun satpam (`?q=&active=`) / buat `{ name, phone, username?, password }` (username kosong → `satpam.<No. HP>`; wajib ganti password saat login pertama) |
| PATCH / DELETE | `/api/v1/security/guards/:id` | Ubah `{ name?, phone?, username?, active? }` (nonaktif → keluar dari semua sesi) / hapus (jadwal yang belum dimulai ikut dihapus) |
| PUT | `/api/v1/security/guards/:id/password` | `{ password }` atur password baru (sesi dikeluarkan, wajib diganti) |
| GET | `/api/v1/security/shifts?from=&to=&guardId=` | Jadwal yang beririsan dengan rentang (ISO, maks. 62 hari). PIC: semua; satpam: miliknya saja |
| POST | `/api/v1/security/shifts` | PIC: `{ guardId, startsAt, endsAt, allRts, rtIds?, note? }` |
| PATCH / DELETE | `/api/v1/security/shifts/:id` | PIC: ubah sebagian / batalkan tugas |
| POST | `/api/v1/security/shifts/copy-week` | PIC: `{ from, to }` salin 7 hari mulai `from` ke `to` → `{ created, skipped[{ guard, shift, reason }], data }` |
| GET | `/api/v1/security/on-duty` | Pengurus & satpam: satpam yang sedang bertugas |
| GET | `/api/v1/security/me` | Satpam: `{ onDuty, shift }` — tombol "Saya tangani"/"Selesai" aktif hanya saat `onDuty` |
| GET | `/api/v1/warga/security/on-duty` | Warga: `{ current[], next[] }` satpam yang menjaga RT-nya sekarang & tugas berikutnya dalam 24 jam (nama, No. HP, jam, RT) |

Format error: `{ "code": "FORBIDDEN_SCOPE", "message": "…" }`.

## Struktur

```
prisma/schema.prisma        model data
prisma/seed.ts              data awal development
scripts/                    CLI: generate-keys, create-rw-admin
src/app/api/v1/**/route.ts  route handler tipis: auth → guard → parse → panggil service
src/modules/<modul>/        *.schema.ts (validasi Zod) + *.service.ts (logika & query)
src/lib/auth/*              password (argon2id), JWT, sesi/refresh token
src/lib/rbac.ts             peran, izin jabatan, menu, guard pembatasan RT
src/lib/validation.ts       skema bersama (HP, username, password) + parseBody/parseQuery/parseId
src/lib/crypto.ts           AES-256-GCM untuk NIK/KK & file, HMAC NIK, NIK tersamar
src/lib/storage.ts          penyimpanan file privat terenkripsi (lokal; nanti MinIO/S3)
src/lib/image.ts            validasi unggahan gambar + hapus metadata EXIF
src/lib/auth/warga.ts       sesi & guard akun warga (aplikasi mobile)
src/lib/audit.ts            audit log
src/lib/errors.ts           ApiError + wrapper handler
src/middleware.ts           CORS untuk dashboard
```

## Aturan keamanan yang dipakai

- Skema input `.strict()` — field tak dikenal ditolak (cegah mass assignment).
- Response hanya memakai `select` kolom publik; `passwordHash` tidak pernah dikirim.
- ID di URL divalidasi UUID; data di luar cakupan dijawab 404/403 tanpa detail.
- Ganti password / nonaktif / hapus akun → semua sesi akun itu dicabut.
- Password awal / reset dari Admin RW wajib diganti pemilik akun; sebelum itu hanya `/me` & ganti password yang bisa diakses.
- Unggahan .docx diperiksa: harus dokumen Word asli, tanpa macro, ukuran & isi dibatasi (cegah zip bomb).
- HTML dari editor dibersihkan (tanpa script, tautan, gambar, atribut event) sebelum disimpan.
- Tanda tangan lama tidak dihapus saat diganti — surat yang sudah ditandatangani tetap memakai TTD saat itu.
- Tidak bisa menonaktifkan/menghapus akun sendiri; minimal satu Admin RW aktif.
- Satu akun aktif per jabatan per RT, dijaga transaksi `Serializable` (aman dari request bersamaan).
- NIK & No. KK terenkripsi AES-256-GCM; pencarian NIK lewat HMAC; API mengembalikan versi tersamar.
- Foto KTP: tipe dicek dari isi file (JPG/PNG), maks. 5 MB, metadata EXIF/GPS dibuang,
  disimpan terenkripsi di `storage/` (di luar folder publik, tidak ikut git).
- Token pengurus (`aud: staff`) dan warga (`aud: warga`) tidak bisa saling dipakai.
- Data RT lain dijawab 404 (keberadaannya tidak bocor).
- Aksi sensitif dicatat di `audit_logs`, termasuk setiap akses NIK lengkap & foto KTP.
- Cookie refresh dashboard `HttpOnly`, `SameSite=Lax`, dan `Secure` di production. `COOKIE_SECURE="false"` hanya untuk
  sementara bila server diakses lewat HTTP tanpa HTTPS (mis. IP + port) — jangan dipakai dengan data warga asli.

Collection Postman: `postman/RW08 API.postman_collection.json` (token & ID tersimpan otomatis).
