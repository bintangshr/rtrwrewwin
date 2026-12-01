# User Flows dan Information Architecture — Rewwin

## Update Fase 1 UI (Flutter Android + PWA)

Prototype klikable sudah mencakup navigasi:

- Beranda, Surat (jika role bukan Security), Keuangan (RT/RW), Informasi, **Keamanan**, Akun
- SOS entry di top bar / FAB
- CCTV: daftar kamera + status “Siap integrasi” (bukan live stream)
- Role demo: Warga, RT, RW/Admin, Security

Alur SOS: konfirmasi → kirim → muncul di hub keamanan → petugas tandai ditangani/selesai.

---

## Prinsip navigasi

Satu codebase Flutter (APK + PWA) untuk semua role. Setelah login, aplikasi memuat role
aktif dan wilayah kewenangan. Isi menu, quick action, filter, dan detail mengikuti
permission (Fase 1: role hardcode; Fase 2+: `capabilities[]` dari `/me`).

Navigasi utama (selaras FE):

- **Beranda** — ringkasan personal/wilayah dan aksi prioritas.
- **Surat** — pengajuan & antrean (disembunyikan untuk Security).
- **Keuangan** — tagihan RW → RT (RT/RW saja).
- **Informasi** — pengumuman serta kritik/saran/pengaduan.
- **Keamanan** — laporan kejadian, SOS, CCTV placeholder.
- **Akun** — profil, bantuan, logout.

Semua halaman memiliki back navigation, judul konteks, dan indikator status. Mode
prototype menampilkan banner UAT (bukan dokumen resmi).

## Peta aplikasi

```mermaid
flowchart TD
  appStart[App Start] --> sessionCheck[Session Check]
  sessionCheck --> login[Login]
  sessionCheck --> roleHome[Role Based Home]
  login --> roleHome
  roleHome --> home[Beranda]
  roleHome --> letters[Surat]
  roleHome --> finance[Keuangan]
  roleHome --> information[Informasi]
  roleHome --> security[Keamanan]
  roleHome --> account[Akun]
  letters --> letterDetail[Detail Surat]
  finance --> billing[Billing]
  information --> announcements[Pengumuman]
  information --> feedback[Kritik Saran]
  security --> incidents[Laporan]
  security --> sos[SOS]
  account --> profile[Profil]
```

## Flow 0 — Login dan session

1. Pengguna membuka APK dan melihat logo RW 08, nama aplikasi, serta versi aplikasi.
2. Pengguna mengisi nomor identitas/username dan password.
3. Client melakukan validasi format lokal lalu mengirim credential melalui HTTPS.
4. Backend mengembalikan session, profil, role, dan scope wilayah.
5. Aplikasi menyimpan session secara aman dan membuka Beranda role terkait.
6. Jika credential salah, tampilkan pesan umum tanpa mengungkap field mana yang benar.
7. Jika session expired, simpan konteks aman bila perlu, arahkan ke login, dan tampilkan
   alasan session berakhir.
8. Logout menghapus session lokal dan cache yang bersifat privat.

## Flow 1 — Beranda Warga

Beranda memprioritaskan:

- Sapaan dan nama warga.
- Status pengajuan surat terakhir.
- Pengumuman terbaru.
- Quick action: Ajukan Surat, Lihat Pengumuman, Buat Pengaduan.

Alur:

1. Warga membuka Beranda.
2. Kartu ringkasan dapat diketuk untuk membuka detail yang sesuai.
3. Jika belum ada data, aplikasi menampilkan empty state dengan CTA yang relevan.
4. Notifikasi status penting ditampilkan sebagai badge, tetapi informasi lengkap tetap
   tersedia pada halaman sumbernya.

## Flow 2 — Pengajuan surat oleh Warga

```mermaid
flowchart LR
  chooseType[Pilih Jenis Surat] --> requirements[Lihat Persyaratan]
  requirements --> form[Isi Form]
  form --> attachments[Upload Lampiran]
  attachments --> review[Review Pengajuan]
  review --> draft[Simpat Draft]
  review --> submit[Kirim Pengajuan]
  submit --> rtReview[Ditinjau RT]
  rtReview --> citizenRevision[Perlu Revisi Warga]
  citizenRevision --> form
  rtReview --> rwReview[Ditinjau RW]
  rwReview --> rtCorrection[Perlu Koreksi RT]
  rtCorrection --> rtReview
  rwReview --> document[Dokumen Terbit plus Stempel TTD]
```

> `disetujui_rw` terpisah, `ditolak`, dan QR = **Deferred** (bukan CTA FE Fase 1).

Detail perilaku (MVP / selaras FE):

1. Warga memilih jenis surat dan melihat persyaratan.
2. Form: data pemohon, keperluan, lampiran (mock di Fase 1), review.
3. Setelah submit → **Ditinjau RT** + nomor pengajuan.
4. RT **Kembalikan ke Warga** → **Perlu Revisi Warga** (alasan wajib) → warga revisi → kembali antrean RT.
5. RT **Teruskan ke RW** (`escalate_to_rw`) → langsung **Ditinjau RW** (bukan step UI terpisah “Diteruskan”).
6. RW **Turunkan ke RT** → **Perlu Koreksi RT** (alasan wajib).
7. RW **Approve, stempel & TTD** (`approve_and_issue`) → **Dokumen Terbit** + endorsement.
8. Unduh Fase 1 = mock; PDF produksi + aset stempel/TTD = Fase 3. QR = opsional F3+.

## Flow 3 — Pemeriksaan awal dan eskalasi oleh RT

1. RT membuka tab **Surat** dan memfilter status.
2. RT membuka detail: profil, form, lampiran, riwayat.
3. **Kembalikan ke Warga** dengan alasan wajib bila data/lampiran salah.
4. Jika OK → **Teruskan ke RW** → status **Ditinjau RW**.
5. Konfirmasi dialog untuk setiap aksi ubah status; audit note tercatat.
6. Data di luar wilayah RT ditolak backend; client tidak menampilkan data parsial.

## Flow 4 — Pemeriksaan final oleh RW/Admin

1. RW/Admin membuka tab **Surat** (antrean **Ditinjau RW**).
2. Detail: data, lampiran, catatan RT, timeline.
3. Kesalahan → **Turunkan ke RT** (alasan wajib).
4. Benar → **Approve, stempel & TTD** → **Dokumen Terbit**.
5. Warga melihat endorsemen visual + unduh contoh; PDF legal digenerate di Fase 3.
6. Setelah terbit, dokumen dikunci dari edit langsung.

## Flow 5 — Penagihan RW → RT

Modul ini mendukung RW menagihkan iuran kepada setiap RT. RW/Admin adalah pihak yang
membuat dan menerbitkan tagihan; RT adalah pihak yang menerima tagihan, melakukan
pembayaran sesuai instruksi RW, lalu mengirim konfirmasi pembayaran. Warga bukan pihak
tertagih dalam flow ini dan tidak melihat tagihan RT secara default.

### RT

1. RT membuka Keuangan dan menerima daftar tagihan yang ditujukan kepada RT-nya.
2. Aplikasi menampilkan total kewajiban RT, jatuh tempo terdekat, dan status periode
   berjalan.
3. RT membuka detail tagihan untuk melihat periode, nominal, rincian, jatuh tempo,
   instruksi pembayaran dari RW, dan riwayat.
4. Setelah membayar melalui mekanisme yang ditentukan RW, RT memilih
   **Konfirmasi Pembayaran**.
5. RT mengisi tanggal bayar, nominal, catatan, dan mengunggah bukti bila diwajibkan.
6. Status berubah menjadi **Menunggu Verifikasi RW**.

### RW/Admin

1. RW/Admin membuka Keuangan dan memilih daftar tagihan.
2. RW/Admin membuat tagihan dengan memilih RT sebagai penerima, jenis iuran, periode,
   nominal, jatuh tempo, dan catatan/instruksi pembayaran.
3. Preview wajib menampilkan RT penerima sebelum tagihan diterbitkan.
4. RW/Admin menerbitkan tagihan; tagihan muncul di akun RT yang dituju.
5. RW/Admin memverifikasi konfirmasi pembayaran dengan melihat detail dan bukti.
6. Aksi **Terima** mengubah status menjadi **Lunas**; aksi **Kembalikan** membutuhkan
   alasan dan mengubah status menjadi **Perlu Perbaikan**.
7. Riwayat status menyimpan pelaku dan waktu.

### Warga

- Tidak memiliki daftar tagihan RW → RT pada akses standar.
- Menu Keuangan tidak menampilkan invoice RT atau kewajiban organisasi RT.
- Jika RW menetapkan capability khusus, Warga hanya melihat data yang secara eksplisit
  diberikan dan bukan otomatis seluruh tagihan RT.

Status billing:

- Draft
- Terbit / Menunggu Pembayaran
- Belum Dibayar
- Menunggu Verifikasi RW
- Lunas
- Jatuh Tempo
- Perlu Perbaikan
- Dibatalkan

## Flow 6 — Pengumuman

### Warga/RT

1. Membuka Informasi → Pengumuman.
2. Melihat daftar pengumuman terbit, kategori, tanggal, dan indikator sudah dibaca.
3. Membuka detail untuk membaca isi dan lampiran.
4. Menggunakan filter kategori atau pencarian.

### RW/Admin

1. Membuka Informasi → Kelola Pengumuman.
2. Membuat draft dengan judul, kategori, isi, lampiran opsional, dan target audiens bila
   fitur tersebut disetujui.
3. Menyimpan draft atau menerbitkan setelah melihat preview.
4. Mengubah pengumuman terbit hanya melalui konfirmasi; riwayat versi tetap tersimpan.
5. Mengarsipkan pengumuman sehingga tidak muncul sebagai informasi aktif.

## Flow 7 — Kritik, saran, dan pengaduan

1. Pengguna membuka Informasi → Pengaduan/Masukan.
2. Memilih tipe: Kritik, Saran, atau Pengaduan.
3. Memilih kategori, mengisi judul dan uraian, menambahkan lokasi/lampiran jika perlu.
4. Melihat preview lalu mengirim.
5. Sistem memberi nomor tiket dan status **Baru**.
6. Pengguna membuka tiket untuk melihat timeline, respons, status, dan menambahkan
   informasi jika diminta.
7. Pengurus membuka antrean sesuai wilayah/permission, memberi respons, menetapkan
   status, dan mencatat tindak lanjut.
8. Status **Selesai** dapat dikonfirmasi pengguna atau otomatis menjadi **Ditutup** sesuai
   aturan yang disepakati.

## Flow 8 — User, role, dan master data oleh RW/Admin

1. RW/Admin membuka Beranda → Kelola Sistem.
2. Memilih User, RT, Jenis Surat, Kategori Pengaduan, atau Parameter Billing.
3. Daftar mendukung pencarian, filter, pagination/infinite scroll, dan empty state.
4. Form create/edit menggunakan validasi inline dan menampilkan dampak perubahan.
5. Menonaktifkan user atau mengubah role membutuhkan konfirmasi eksplisit.
6. Semua aksi administratif masuk ke Audit Activity.
7. Role tidak dapat menghapus data transaksi; gunakan status nonaktif/arsip bila
   diperlukan untuk menjaga riwayat.

## Flow 9 — Dashboard dan laporan

### Warga

- Pengajuan surat milik sendiri.
- Pengumuman terbaru.

Warga hanya melihat ringkasan billing bila capability khusus diberikan.

### RT

- Jumlah warga sesuai wilayah.
- Surat menunggu verifikasi dan riwayat status.
- Tagihan RW kepada RT tersebut dan status pembayarannya.
- Pengaduan yang menjadi kewenangan RT.

### RW/Admin

- Total warga dan RT.
- Surat per status dan tren periode.
- Tagihan yang diterbitkan RW per RT, lunas, belum bayar, dan jatuh tempo.
- Pengaduan per kategori/status.
- Aktivitas sistem.
- Filter periode dan RT; laporan yang lebih kompleks mengikuti kontrak backend.

Dashboard menggunakan skeleton loading, kartu ringkasan, list prioritas, dan CTA ke
daftar detail. Angka tanpa data menampilkan `0` dengan label yang jelas, bukan blank.

## State transition

### Surat (MVP)

`Ditinjau RT → Ditinjau RW → Dokumen Terbit`

Cabang:

- `Ditinjau RT → Perlu Revisi Warga → Ditinjau RT`
- `Ditinjau RW → Perlu Koreksi RT → Ditinjau RT → Ditinjau RW`

Issue: `Ditinjau RW --approve_and_issue(+stempel+TTD)→ Dokumen Terbit`

Deferred: `ditolak`, status terpisah `disetujui_rw`, QR verify.

Setiap return/revisi wajib alasan, pelaku, waktu, target role.

### Pengaduan

`Baru → Diproses → Menunggu Informasi → Diproses → Selesai → Ditutup`

Pengurus dapat mengembalikan status sesuai permission; setiap transisi membutuhkan
catatan jika status berubah menjadi Ditolak, Selesai, Ditutup, atau Perlu Informasi.

### Pengumuman

`Draft → Terbit → Diarsipkan`

### User

`Undangan/Belum Aktif → Aktif → Nonaktif`

## Prinsip error dan offline

- Setiap request memiliki loading, success, empty, error, dan retry state.
- Form tidak kehilangan input saat upload gagal; lampiran yang gagal dapat diulang.
- Aplikasi tidak mengklaim transaksi berhasil sebelum backend mengonfirmasi.
- Pada koneksi terputus, tampilkan banner offline dan batasi aksi mutasi; data privat
  tidak disimpan ke log atau cache tanpa kebijakan yang jelas.
- Untuk aksi ganda akibat retry, backend harus mendukung idempotency key pada submit
  transaksi penting.
