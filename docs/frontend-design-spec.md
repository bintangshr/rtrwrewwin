# Frontend Design Specification — Rewwin (Flutter Android + PWA)

> **Update Sep 2026:** implementasi = **Flutter** (APK + Web/PWA shell ~720px), bukan
> Compose. IA navigasi = **Beranda / Surat / Keuangan / Informasi / Keamanan / Akun**
> (bukan “Layanan”). QR dokumen = Deferred. Lihat [`open-decisions.md`](open-decisions.md)
> dan [`phases/fe-uiux-backlog.md`](phases/fe-uiux-backlog.md).

## Tujuan desain

Satu aplikasi untuk Warga, RT, RW/Admin, dan Security tanpa memaksa pengguna memahami
proses administrasi internal. Warga mendapat jalur singkat layanan utama; pengurus
mendapat antrean, filter, dan jejak proses yang cukup untuk bekerja dari perangkat mobile
atau PWA sempit.

Target awal:

- Android kelas menengah (portrait default) + PWA browser sempit.
- Bahasa Indonesia.
- Koneksi seluler yang dapat terputus.
- Distribusi APK di luar Play Store; PWA untuk akses cepat tanpa install.
- Material 3 / Flutter Material sebagai fondasi komponen.

## Acuan visual dan aset brand

Referensi visual utama adalah folder Stitch:

`/Users/chon/Downloads/stitch_rewwin_digital_app_phase_1`

Referensi tersebut dipakai untuk mempertahankan arah **Modern Corporate**, layout mobile
berbasis Material 3, font Inter, whitespace luas, card dengan tonal layering, bottom
navigation, status badge, dan pola dashboard pengurus. Screen dari Stitch menjadi referensi
interaksi, bukan source code production.

Aset logo resmi yang digunakan dalam desain:

![Logo RW 08 Rewwin](assets/rewwin-rw08-logo.png)

- File: `docs/assets/rewwin-rw08-logo.png`
- Logo utama digunakan pada splash, login, header identitas, dan halaman bantuan.
- Jangan menempatkan logo penuh pada card kecil atau bottom navigation karena akan sulit
  dibaca; gunakan mark `RW 08` atau icon yang telah disiapkan jika diperlukan.
- Logo selalu berada pada surface putih atau surface sangat terang agar detail merah,
  biru, dan teks “REWWIN” tetap terbaca.
- Jangan mengubah proporsi, memotong elemen utama, atau menambahkan gradient baru pada
  logo. Gradient hanya digunakan pada elemen UI pendukung.

Arahan visual final: pertahankan fondasi biru profesional dari Stitch, tambahkan merah
brand sebagai aksen aksi dan identitas, lalu gunakan surface biru keabu-abuan yang sangat
ringan agar antarmuka tetap bersih, hangat, dan tidak terlihat seperti dashboard teknis.

## Prinsip visual dan interaksi

1. **Jelas sebelum cepat** — status, pemilik aksi, dan konsekuensi selalu terlihat.
2. **Satu aksi utama per layar** — CTA utama menggunakan label kerja, bukan “OK”.
3. **Progressive disclosure** — detail teknis seperti audit timeline muncul saat dibutuhkan.
4. **Aman secara default** — aksi submit, approve, reject, publish, dan menonaktifkan akun
   membutuhkan konfirmasi dan tidak bisa dilakukan dua kali tanpa feedback.
5. **Tahan gangguan koneksi** — input dan progres upload tidak hilang ketika request gagal.
6. **Role-aware, bukan role-confusing** — fitur yang tidak diizinkan tidak muncul sebagai
   CTA aktif; pengguna tetap melihat penjelasan jika suatu data memang di luar akses.
7. **Dapat dipindai** — list memakai hierarchy, status badge, tanggal, dan metadata singkat.

## Struktur layar umum

### App shell

- Top app bar: judul halaman, back button bila bukan root, dan aksi kontekstual maksimal
  dua item.
- Body: konten scrollable dengan padding horizontal 16 dp.
- Bottom navigation (role-aware): **Beranda, Surat, Keuangan, Informasi, Keamanan, Akun**.
  - Surat disembunyikan untuk Security.
  - Keuangan disembunyikan untuk Warga (dan Security) — khusus penagihan RW → RT.
- FAB SOS untuk Warga/Security; tidak bentrok dengan CTA primer body.
- Snackbar untuk feedback singkat; error penting tetap di layar sampai dipahami.
- Banner prototype UAT wajib terlihat di layar data (bukan dokumen resmi / belum API).

### Hierarchy halaman

```text
App shell
├── Beranda
│   ├── Ringkasan role
│   ├── Aksi prioritas
│   └── Aktivitas terbaru
├── Surat (bukan tab "Layanan")
│   ├── List + filter status
│   ├── Detail + timeline + aksi role
│   └── Form ajukan / revisi (Warga)
├── Keuangan (RT/RW)
│   ├── Daftar tagihan
│   └── Detail / bayar mock / verifikasi
├── Informasi
│   ├── Pengumuman (+ CRUD RW)
│   └── Kritik/saran
├── Keamanan
│   ├── Laporan kejadian
│   ├── SOS hub
│   └── CCTV placeholder
└── Akun
    ├── Profil
    ├── Bantuan
    └── Logout
```

## Screen inventory

### Foundation dan akses

| ID | Layar | Role | Konten dan aksi utama |
| --- | --- | --- | --- |
| F-01 | Splash/version | Semua | Logo RW 08, nama aplikasi, versi, pemeriksaan session |
| F-02 | Login | Semua | Username/nomor identitas, password, masuk, bantuan login |
| F-03 | Session expired | Semua | Alasan singkat, masuk kembali |
| F-04 | Tidak berwenang | Semua | Penjelasan akses, kembali ke Beranda, kontak admin |
| F-05 | Offline/error global | Semua | Status koneksi, retry, waktu data terakhir bila ada |
| F-06 | Profil | Semua | Data diri, role, RT, edit field yang diizinkan |
| F-07 | Bantuan | Semua | FAQ singkat, kontak PIC, versi aplikasi |

### Beranda

| ID | Layar | Role | Konten dan aksi utama |
| --- | --- | --- | --- |
| H-01 | Beranda Warga | Warga | Status surat terakhir, pengumuman, quick actions; billing hanya dengan capability khusus |
| H-02 | Beranda RT | RT | Surat perlu tinjau, tagihan RW kepada RT, pengaduan, quick actions |
| H-03 | Beranda RW/Admin | RW/Admin | KPI tagihan per RT, surat/pengaduan, aktivitas, kelola sistem |
| H-04 | Detail aktivitas | Pengurus | Timeline aksi, pelaku, waktu, tautan ke objek |

### Surat

| ID | Layar | Role | Konten dan aksi utama |
| --- | --- | --- | --- |
| S-01 | Daftar surat saya | Warga | Filter status, cari nomor, CTA Ajukan Surat |
| S-02 | Pilih jenis surat | Warga | Kartu jenis surat, persyaratan, info data yang dibutuhkan |
| S-03 | Form surat | Warga | Stepper form, validasi inline, Simpan Draft/Lanjut |
| S-04 | Lampiran surat | Warga | Daftar file, progress upload, retry, hapus sebelum submit |
| S-05 | Review pengajuan | Warga | Ringkasan, checkbox konfirmasi, Kirim Pengajuan |
| S-06 | Detail pengajuan | Semua sesuai scope | Data, status, timeline, revisi, dokumen, pengesahan stempel/TTD (QR Deferred) |
| S-07 | Antrean verifikasi | RT | Filter RT/status/tanggal, daftar prioritas |
| S-08 | Pemeriksaan awal | RT | Profil, form, lampiran, Kembalikan ke Warga / Teruskan ke RW |
| S-09 | Antrean pemeriksaan RW | RW/Admin | Filter nomor/nama/RT/jenis/status/tanggal |
| S-10 | Pemeriksaan final dan terbitkan | RW/Admin | Review, Turunkan ke RT, Approve + stempel & TTD (issue) |
| S-11 | Template surat | RW/Admin | Daftar, buat/edit/arsip template, field wajib (Fase 3) |
| S-12 | Dokumen surat | Warga/RT/RW | Viewer/download mock; PDF produksi + QR opsional F3 |

### Billing — penagihan RW → RT

Billing adalah proses RW menagihkan iuran kepada setiap RT. Semua screen di bawah ini
memakai `billToRtId` sebagai penerima tagihan; Warga tidak melihat screen billing pada
akses standar.

| ID | Layar | Role | Konten dan aksi utama |
| --- | --- | --- | --- |
| B-01 | Ringkasan tagihan | RT/RW/Admin | RT: kewajiban RT; RW/Admin: total tagihan per RT, lunas, belum bayar, jatuh tempo |
| B-02 | Daftar tagihan | RT/RW/Admin | RT: tagihan milik RT; RW/Admin: filter penerima RT/periode/status |
| B-03 | Detail tagihan | RT/RW/Admin | Penerima RT, rincian, instruksi RW, status, riwayat |
| B-04 | Konfirmasi pembayaran | RT | Tanggal, nominal, catatan, upload bukti |
| B-05 | Buat dan terbitkan tagihan | RW/Admin | Pilih RT penerima, jenis, periode, nominal, jatuh tempo, instruksi, preview |
| B-06 | Verifikasi pembayaran | RW/Admin | Bukti, detail, Terima/Kembalikan dengan alasan |
| B-07 | Riwayat billing | RT/RW/Admin | Riwayat status dan filter periode |

### Informasi dan masukan

| ID | Layar | Role | Konten dan aksi utama |
| --- | --- | --- | --- |
| I-01 | Daftar pengumuman | Semua | Kategori, status baca, tanggal, pencarian |
| I-02 | Detail pengumuman | Semua | Isi, lampiran, tanggal terbit |
| I-03 | Kelola pengumuman | RW/Admin | Draft/terbit/arsip, edit, preview, publish |
| I-04 | Daftar masukan | Pengirim/pengurus | Filter tipe/status/kategori, nomor tiket |
| I-05 | Buat masukan | Semua | Tipe, kategori, judul, uraian, lokasi/lampiran |
| I-06 | Detail masukan | Pengirim/pengurus | Timeline, respons, status, tindak lanjut |
| I-07 | Tindak lanjut masukan | RT/RW/Admin | Respons, status, catatan internal sesuai permission |

### Administrasi dan reporting

| ID | Layar | Role | Konten dan aksi utama |
| --- | --- | --- | --- |
| A-01 | Kelola pengguna | RW/Admin | Cari, filter role/RT/status, buat/edit/nonaktifkan |
| A-02 | Form pengguna | RW/Admin | Profil, role, RT, status aktif, validasi |
| A-03 | Kelola RT | RW/Admin | Daftar dan detail RT, PIC/keterangan |
| A-04 | Master jenis surat | RW/Admin | Jenis, field, persyaratan, template |
| A-05 | Master kategori | RW/Admin | Kategori pengaduan dan status aktif |
| A-06 | Dashboard laporan | RW/Admin/RT | KPI, filter periode/RT/status, daftar detail |
| A-07 | Audit activity | RW/Admin | Pelaku, aksi, objek, waktu, filter |

## Spesifikasi wireframe per pola

### Beranda warga

```text
[Logo/nama RW]                         [Notifikasi]
Selamat pagi, [Nama]

[ Status Pengajuan Surat                  > ]
  Surat keterangan warga · Ditinjau RT

[Ajukan Surat] [Buat Pengaduan]

Pengumuman terbaru
[card pengumuman]

[Beranda] [Surat] [Informasi] [Keamanan] [Akun]
```

### Detail dan review transaksi

```text
[<] Detail Pengajuan                     [⋮]
[Status badge] Ditinjau RW
Nomor: SR-2026-0001

Timeline
● Diajukan Warga
● Pemeriksaan RT
● Pemeriksaan RW          ← current
○ Surat terbit

Data pemohon
[label] nilai

Lampiran
[file card] [Lihat]

[Aksi utama sesuai role]
```

### Antrean pengurus

```text
[<] Perlu Ditinjau                       [Filter]
[Cari nomor, nama warga...]
[Semua status] [RT] [Tanggal]

[status] Nama warga
        Jenis layanan · tanggal
        [metadata]

[status] Nama warga
        Jenis layanan · tanggal

[FAB +] bila role dapat membuat data
```

## Design system Material 3

### Token awal

Token berikut adalah baseline yang diturunkan dari logo dan referensi Stitch. Nilai final
tetap dikunci setelah review visual dengan PIC RW. Semua komponen harus menggunakan token,
bukan warna atau spacing hard-coded di layar.

Color roles:

- `primary`: `#123E7A` — biru navy Rewwin untuk app bar, navigasi aktif, dan CTA utama.
- `onPrimary`: `#FFFFFF`.
- `primaryContainer`: `#DCE8FA` — surface biru lembut untuk kartu dan selected state.
- `onPrimaryContainer`: `#092B62`.
- `secondary`: `#B01832` — merah brand yang diperdalam agar tetap terbaca pada teks/icon.
- `onSecondary`: `#FFFFFF`.
- `secondaryContainer`: `#FDE1E6` — aksen merah lembut untuk highlight dan CTA alternatif.
- `onSecondaryContainer`: `#781326`.
- `tertiary`: `#2E74C9` — biru cerah sebagai aksen ilustrasi dan informasi.
- `surface`: `#F7F9FD` — latar aplikasi.
- `surfaceContainerLowest`: `#FFFFFF` — card utama.
- `surfaceContainerLow`: `#EEF3FA`.
- `surfaceContainer`: `#E3EBF6`.
- `onSurface`: `#10213D`.
- `onSurfaceVariant`: `#536176`.
- `outline`: `#7C8A9D`.
- `outlineVariant`: `#CBD5E1`.
- `error`: `#B42318`.
- `success`: `#287A55`.
- `warning`: `#A76400`.
- `info`: `#2369B8`.

Status:

- success untuk Disetujui/Lunas/Selesai.
- warning untuk Menunggu/Jatuh Tempo.
- error untuk Ditolak/Gagal.
- info untuk Ditinjau/Diteruskan/Diproses.

Merah brand dipakai sebagai aksen terukur untuk identitas, CTA alternatif, indikator
penting, dan ilustrasi. Jangan menjadikan seluruh layar merah atau memakai merah brand
untuk status error sekaligus; status error tetap memakai token `error`.
- Spacing: basis 4 dp dengan skala 4, 8, 12, 16, 20, 24, 32.
- Corner radius: 8 dp untuk input/button, 12 dp untuk card, 16 dp untuk surface besar.
- Minimum touch target: 48 × 48 dp.
- Typography: Material 3 display/headline/title/body/label; body minimal 14 sp, default
  line height yang mudah dibaca.
- Elevation: gunakan surface container dan tonal elevation sebelum shadow.

### Komponen bersama

- `AppScaffold`, `TopBar`, `BottomNavigation`, `SectionHeader`.
- `PrimaryButton`, `SecondaryButton`, `TextButton`, `DestructiveButton`.
- `TextField`, `DropdownField`, `DateField`, `CurrencyField`, `FilePickerField`.
- `StatusBadge`, `Timeline`, `MetricCard`, `ListItem`, `EmptyState`, `ErrorState`.
- `FilterChips`, `SearchField`, `ConfirmDialog`, `BottomSheet`.
- `UploadProgress`, `DocumentCard`, `QrVerificationCard`, `Skeleton`.

### Aturan form

- Label selalu terlihat; placeholder bukan pengganti label.
- Field wajib memakai indikator yang konsisten dan pesan error spesifik.
- Validasi dilakukan saat field selesai diisi dan saat submit.
- Format Rupiah ditampilkan terformat, tetapi payload menyimpan integer dalam satuan
  rupiah.
- Picker tanggal memakai locale Indonesia dan menampilkan timezone yang disepakati.
- Destructive action tidak memakai warna primer dan selalu menjelaskan dampaknya.

## Content rules Bahasa Indonesia

- Gunakan sapaan formal-sederhana: “Anda” pada instruksi, nama pengguna pada personalisasi.
- Gunakan kalimat aktif: “Kirim Pengajuan”, “Simpan Draft”, “Setujui Pengajuan”.
- Jangan memakai istilah teknis kepada warga seperti “mutation”, “payload”, atau “role
  guard”.
- Status surat MVP (konsisten FE/API):
  - `ditinjau_rt` → “Ditinjau RT”
  - `perlu_revisi_warga` → “Perlu Revisi Warga”
  - `ditinjau_rw` → “Ditinjau RW” (alias legacy `diteruskan_ke_rw` = label sama)
  - `perlu_koreksi_rt` → “Perlu Koreksi RT”
  - `dokumen_terbit` → “Dokumen Terbit” (hasil approve_and_issue + stempel/TTD)
  - Deferred: `disetujui_rw` terpisah, `ditolak`, QR card
- Status billing:
  - `Paid` → “Lunas”
  - `Unpaid` → “Belum Dibayar”
  - `Pending Payment Verification` → “Menunggu Verifikasi RW”
  - `Resolved` → “Selesai”
- Format nominal: `Rp 125.000`, tanpa desimal untuk rupiah bulat.
- Format tanggal: `31 Agustus 2026` pada detail; `31 Agu` pada list jika ruang terbatas.
- Pesan sukses menyebut hasil: “Pengajuan surat berhasil dikirim. Nomor: SR-...”.
- Pesan error menyebut tindakan: “Upload gagal. Periksa koneksi lalu coba lagi.”
- Empty state menjelaskan kondisi dan menyediakan CTA:
  “Belum ada pengajuan surat. Ajukan surat sekarang.”
- Konfirmasi tidak ambigu:
  “Kirim pengajuan ini?” / “Kirim Pengajuan” / “Periksa Kembali”.

## Accessibility dan quality bar

- Kontras teks dan status memenuhi WCAG AA sejauh didukung tema final.
- Semua ikon dengan makna memiliki content description.
- Status tidak disampaikan hanya melalui warna; selalu ada label teks/icon.
- Fokus keyboard/switch access mengikuti urutan visual.
- Ukuran teks mengikuti system font scaling tanpa clipping pada 200% bila memungkinkan.
- Rotasi layar, font scaling, dan layar tanpa data diuji pada alur kritis.
- Form, upload, konfirmasi status, dan retry dapat digunakan tanpa gesture kompleks.

## Acceptance checklist desain

- Setiap screen inventory memiliki owner role, entry point, CTA utama, dan error state.
- Tidak ada aksi administratif yang tampil aktif untuk Warga.
- Status dan istilah sama di Beranda, list, detail, notifikasi, dan UAT.
- Setiap aksi mutasi memiliki success, error, retry, dan duplicate-submit behavior.
- Komponen baru tidak dibuat jika komponen shared dapat digunakan.
- Detail surat dan billing tetap terbaca pada layar 320 dp.
- Prototype alur surat Warga → pemeriksaan RT → eskalasi RW → form approved ke Warga,
  termasuk cabang RW menurunkan kembali ke RT, dan penagihan RW → RT dapat dijalankan
  tanpa dead end.
