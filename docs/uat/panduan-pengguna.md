# Buku Manual Pemakaian

**Rewwin · Sistem Digital RW 08**  
Untuk warga, satpam, dan pengurus RT/RW. Versi 2.2 · 21 Oktober 2026  

Screenshot dashboard diambil dari produksi. Screenshot aplikasi diambil dari Rewwin (HP) pada tanggal yang sama. Nama di gambar aplikasi adalah data contoh untuk buku ini, bukan data operasional.

Buku ini bahan training dan acuan operasional. Setiap orang cukup membaca bagian jabatannya, lalu bagian alur yang menyentuh tugasnya (surat, darurat, atau uang).

| Item | Nilai |
| --- | --- |
| Aplikasi HP | Rewwin (Android) |
| Dashboard pengurus | http://localhost:5173 |
| Zona waktu | WIB |
| Password | Minimal 8 karakter, ada huruf dan angka |
| Darurat resmi | 112 / pemadam / polisi. Rewwin tidak menggantikan itu. |

Pendamping teknis: Arikaiva.  
Buku khusus PIC Keamanan: [panduan-pic-keamanan.md](panduan-pic-keamanan.md).

---

## Cara memakai buku ini

1. Baca **Bagian A** (semua orang).
2. Lompat ke bagian peran Anda (B sampai G).
3. Bila tugas Anda menyinggung surat, SOS, atau iuran RT, baca juga **Bagian H**.
4. Bila tersendat, cek **Bagian J** sebelum menghubungi Arikaiva.

Jangan janjikan fitur yang ada di **Bagian I**. Itu belum hidup.

---

## Daftar isi

- [A. Peta sistem](#a-peta-sistem)
- [B. Warga](#b-warga)
- [C. Satpam](#c-satpam)
- [D. Pengurus RT](#d-pengurus-rt)
- [E. Pengurus RW](#e-pengurus-rw)
- [F. PIC Keamanan RW](#f-pic-keamanan-rw)
- [G. Dua akun di satu HP](#g-dua-akun-di-satu-hp)
- [H. Alur lintas peran](#h-alur-lintas-peran)
- [I. Yang belum bisa dipakai](#i-yang-belum-bisa-dipakai)
- [J. Bila tersendat](#j-bila-tersendat)
- [K. Checklist training](#k-checklist-training)
- [L. Istilah di layar](#l-istilah-di-layar)

---

## A. Peta sistem

Rewwin punya **dua pintu masuk**. Pintu yang salah adalah penyebab keluhan login yang paling sering.

| Siapa | Masuk lewat | Identitas login |
| --- | --- | --- |
| Warga | Aplikasi Rewwin, chip **Warga** | No. WhatsApp terdaftar **atau** NIK 16 digit, plus password |
| Pengurus RT/RW / PIC | Dashboard web, **atau** aplikasi chip **Pengurus** | Dashboard: username + password. Aplikasi: No. HP + password |
| Satpam | Aplikasi Rewwin, chip **Satpam** | No. HP + password. **Dashboard ditolak.** |

![Masuk dashboard pengurus](screenshots/01-dashboard-login.png)

*Dashboard: username atau No. HP, lalu password. Bukan tempat masuk warga atau satpam.*

![Masuk aplikasi sebagai warga](screenshots/12-app-login-warga.png)

*Aplikasi, chip Warga: No. WhatsApp (atau NIK 16 digit) dan password.*

![Masuk aplikasi sebagai pengurus](screenshots/13-app-login-pengurus.png)

![Masuk aplikasi sebagai satpam](screenshots/16-app-login-satpam.png)

*Aplikasi, chip Pengurus atau Satpam: pengurus pakai username/HP, satpam pakai No. HP. Satpam jangan buka dashboard.*

Menu mengikuti jabatan. Yang bukan wewenang Anda **tidak tampil**, bukan dikunci. Bila sebuah menu tidak ada, itu bukan rusak.

### A.1 Yang dikerjakan di mana

| Tugas | Aplikasi Rewwin | Dashboard web |
| --- | --- | --- |
| Daftar warga, ajukan surat, SOS, lihat satpam jaga | Ya | Tidak |
| TTD surat, tangani pengaduan, kirim pengumuman, tangani SOS | Ya (tab sesuai izin) | Ya |
| Data KK, import Excel, reset password warga, kelola pengurus | Tidak (pratinjau / belum) | Ya |
| Tagihan RT ke kas RW, verifikasi setoran, kas, laporan | Tidak | Ya |
| Buat akun satpam, susun jadwal jaga | Lihat jadwal saja | Ya (Ketua RW / PIC) |
| Login satpam | Ya | Tidak |

### A.2 Aturan yang berlaku untuk semua

- Ganti password awal saat masuk pertama. Sampai diganti, fitur lain dikunci.
- Mengganti password mengeluarkan akun itu dari perangkat lain.

![Akun dan keamanan pengurus](screenshots/10-dashboard-akun.png)
- Izinkan notifikasi Rewwin (dan notifikasi browser untuk pengurus di laptop). Tanpa itu, SOS dan surat tidak berbunyi saat HP terkunci.
- Komputer atau HP pos jaga: tekan **Keluar** setelah selesai.
- Data berubah orang lain: halaman dimuat ulang. Periksa lagi sebelum menyimpan.
- SOS di Rewwin memberitahu warga dan pengurus se-RW. Untuk nyawa, kebakaran, atau kekerasan, telepon layanan resmi **dulu**.

### A.3 Siapa menghubungi siapa

| Masalah | Hubungi |
| --- | --- |
| Warga lupa password, NIK salah, KK terkunci | Pengurus RT |
| Pengurus RT lupa password, izin menu hilang | Ketua RT, atau Ketua RW |
| Pengurus RW / PIC lupa password | Ketua RW |
| Satpam lupa password, jadwal kosong, nomor HP salah | PIC Keamanan RW (atau Ketua RW) |
| Aplikasi tidak bisa dibuka, server down, bug | Arikaiva |

---

## B. Warga

Warga memakai **hanya aplikasi Rewwin**. Tidak ada dashboard untuk warga.

### B.1 Daftar

1. Buka Rewwin → **Daftar** (bukan Masuk).
2. Isi nama kepala keluarga, NIK 16 digit, No. HP/WhatsApp, pilih RT, buat password.
3. Tunggu persetujuan pengurus RT. Anda mendapat notifikasi saat disetujui.
4. Sebelum disetujui: tab yang hidup hanya **Beranda** dan **Akun**. Surat, iuran, SOS, dan kartu satpam belum bisa dipakai.

![Registrasi mandiri di aplikasi](screenshots/14-app-register.png)

Bila NIK Anda sudah dicatat pengurus sebelumnya, data KK bisa **terkunci** sampai RT menyetujui. Itu sengaja: data milik catatan RT, bukan form kosong. Lengkapi yang masih diminta (seringnya foto KTP), lalu hubungi pengurus RT.

### B.2 Masuk

- Pakai **No. WhatsApp** yang didaftarkan, plus password.
- NIK 16 digit juga diterima, tetapi nomor HP lebih andal (NIK di layar kadang tersamar).
- Lupa password: **Lupa password**, isi No. HP terdaftar. Permintaan masuk ke pengurus RT. Jangan coba username dashboard.

![Lupa password warga](screenshots/15-app-lupa-password.png)

Password baru: minimal 8 karakter, ada huruf dan angka.

### B.3 Setelah disetujui: lengkapi KK

**Akun → Data keluarga**: No. KK, alamat, status tinggal, anggota.  
**Akun → Foto KTP**: foto jelas, satu sisi, tanpa kilap.

Nama, NIK, dan No. HP kepala keluarga hanya bisa diubah pengurus RT. Salah ketik saat daftar? Hubungi RT, jangan daftar ulang dengan NIK yang sama.

![Tab Akun warga](screenshots/20-app-warga-akun.png)

Tanpa data KK lengkap (termasuk KTP), tombol ajukan surat mengarah ke pelengkapan dulu. Server menolak pengajuan KK yang belum lengkap.

### B.4 Tab yang tampil

| Tab | Isi |
| --- | --- |
| **Beranda** | Status akun, SOS, kartu satpam yang sedang jaga, pelacak surat, pintasan layanan, pengumuman |
| **Surat** | Ajukan, lacak, unduh. Baru tampil setelah disetujui |
| **Iuran** | Pratinjau. **Belum bisa bayar.** Tanyakan tagihan ke RT |
| **Akun** | KK, KTP, anggota, notifikasi, ganti password, bantuan, kontak RT, keluar |

Tombol darurat (FAB) hanya untuk akun yang sudah disetujui.

![Beranda warga](screenshots/17-app-warga-beranda.png)

*Beranda setelah disetujui: status akun, SOS, satpam jaga, pintasan layanan. Surat dan iuran masih 0 karena data operasional dikosongkan.*

### B.5 Mengajukan surat (template RW)

1. **Surat → Ajukan surat** → pilih jenis.
2. Data kepala keluarga dan alamat terisi dari KK. Isi keperluan dan lampiran bila diminta.
3. Kirim. Urutan di layar: **Menunggu TTD RT → Menunggu TTD RW → Selesai**. Beberapa jenis surat hanya RT, atau hanya RW.
4. Diminta revisi: buka surat, baca catatan, **Perbaiki & ajukan ulang**.
5. Ditolak: alasan tampil. Ajukan baru bila masih perlu.
6. **Selesai**: **Unduh surat**. PDF sudah ada TTD dan nomor.

![Tab Surat warga](screenshots/18-app-warga-surat.png)

### B.6 TTD dokumen PDF (form Disdukcapil / instansi)

Pakai ini bila form-nya **bukan** template RW: formulir kelurahan, Disdukcapil, sekolah, dan sejenisnya.

1. Isi form di luar Rewwin, simpan sebagai PDF.
2. Tab Surat → **TTD dokumen PDF**.
3. Unggah PDF (maksimal 10 MB, 20 halaman, **tanpa** kata sandi PDF).
4. Pengurus menempatkan TTD di halaman yang benar, lalu mengesahkan.
5. Unduh hasil setelah status Selesai.

PDF yang terkunci kata sandi, atau file bukan PDF, ditolak.

### B.7 Pengaduan, kritik, saran

Dari Beranda (pintasan) atau menu terkait: pilih jenis, kategori, judul, penjelasan. Lokasi dan maksimal 3 foto opsional.

Lacak seperti pesanan: **Baru → Diproses → Selesai**, atau **Ditolak** beserta alasan. Setiap perubahan ada notifikasi.

Ini bukan SOS. Jangan pakai pengaduan untuk maling yang sedang terjadi.

### B.8 Darurat (SOS)

1. Tombol **Darurat** (atau banner di Beranda).
2. Pilih jenis: kesehatan, kebakaran, maling, atau lainnya (wajib tulis pesan).
3. Konfirmasi. Pengurus, satpam yang jaga, dan warga se-RW mendapat peringatan. KK Anda sendiri tidak dikirimi duplikat.
4. Salah tekan: buka peringatan itu → **Batalkan**. Warga lain diberi tahu bahwa itu batal.

Anda tidak menandai selesai. Itu tugas pengurus atau satpam yang sedang jaga.

![Form SOS warga](screenshots/21-app-warga-sos.png)

Bila ada satpam bertugas di RT Anda, kartu **Satpam jaga** tampil di Beranda (nama, jam, RT, telepon / WhatsApp). Layar **Satpam** memuat daftar yang sama. Kartu kosong artinya tidak ada satpam aktif yang jadwalnya mencakup RT Anda jam ini.

![Satpam yang sedang jaga](screenshots/22-app-warga-satpam.png)

### B.9 Pengumuman dan notifikasi

- Beranda: **Kabar Lingkungan**.
- Ikon lonceng: surat, pengaduan, pengumuman, darurat, reset password.
- **Kontak pengurus RT**: WhatsApp, dari Akun atau Beranda.

### B.10 Iuran warga

Tab Iuran ada supaya kelak bisa dipakai. **Hari ini tidak bisa bayar, unggah bukti, atau melihat tunggakan pribadi.** Tanyakan iuran ke pengurus RT. Setoran RT ke kas RW dikerjakan Bendahara di dashboard, bukan di HP warga.

![Tab Iuran (pratinjau)](screenshots/19-app-warga-iuran.png)

---

## C. Satpam

Satpam adalah petugas jaga, bukan pengurus surat. Akun dibuat PIC Keamanan RW atau Ketua RW.

### C.1 Masuk

1. Rewwin → chip **Satpam** (bukan Warga, bukan Daftar).
2. No. HP yang diberikan PIC, plus password awal.
3. Wajib ganti password.
4. Izinkan notifikasi.

Jangan buka http://localhost:5173. Akun satpam ditolak di browser.

Lupa password: hubungi PIC. Tidak ada “lupa password” mandiri untuk satpam.

Chip **Satpam** di layar masuk: lihat screenshot di [Bagian A](#a-peta-sistem).

### C.2 Tab

| Tab | Isi |
| --- | --- |
| **Darurat** | Daftar SOS se-RW. **Saya tangani** hanya hidup saat Anda sedang bertugas |
| **Jadwal** | Jadwal jaga **Anda**. Tidak bisa diubah dari HP |
| **Akun** | Profil satpam, tautan akun warga (bila Anda juga warga di perumahan ini), ganti password, keluar |

Yang **tidak** tampil: tanda tangan surat, billing, buku data warga, dashboard web. Itu bukan tugas satpam.

![Tab Darurat satpam](screenshots/23-app-satpam-darurat.png)

![Jadwal jaga satpam](screenshots/24-app-satpam-jadwal.png)

![Akun satpam](screenshots/25-app-satpam-akun.png)

### C.3 Saat jam jaga

- Nama dan No. HP Anda tampil di Beranda warga RT yang Anda jaga. Pastikan nomor di akun benar-benar di SIM Anda.
- SOS masuk: buka detail → **Saya tangani** → telepon pelapor → ke lokasi.
- Tutup kejadian: **Tandai selesai**, **wajib tulis catatan** (minimal 3 huruf). Contoh: “sudah diamankan, warga tenang”.
- Di luar jam jaga Anda tetap melihat daftar SOS, tetapi tombol tangani mati.

Salah tekan SOS sendiri: **Batalkan** di peringatan itu.

### C.4 Bila juga warga

Dari tab Akun: **Buka aplikasi warga** / **Hubungkan akun warga**. Sesi satpam dan sesi keluarga terpisah. Tombol darurat keluarga memakai akun warga, bukan akun jaga.

---

## D. Pengurus RT

Pengurus RT memakai **dashboard** untuk data KK dan uang, serta **aplikasi** (chip Pengurus, No. HP) untuk TTD, pengaduan, pengumuman, dan darurat di lapangan.

Menu mengikuti jabatan dan izin dari Ketua RW. Yang tidak tampil memang bukan wewenang Anda.

| Jabatan | Dashboard (inti) | Aplikasi (tab tipikal) |
| --- | --- | --- |
| **Ketua RT** | Ringkasan, Data Warga, Surat, Pengaduan, Pengumuman, Pengurus RT, Tagihan RW (bila diizinkan), Darurat, Setting | Surat, Info, Laporan, Darurat, Akun |
| **Sekretaris RT** | Sesuai izin (biasanya surat, pengaduan, pengumuman, data warga terbatas) | Surat / Info / Laporan / Darurat sesuai izin |
| **Bendahara RT** | **Tagihan dari RW**, Darurat, Setting | Darurat, Akun (Info bila ada modul pengumuman) |
| **Staf RT** | Hanya yang diizinkan Ketua RT | Hanya yang diizinkan |

RT **tidak** mengatur satpam dan jadwal jaga. SOS di RT Anda: tangani yang terjadi di RT itu.

Pengurus lapangan memakai aplikasi (chip **Pengurus**). Antrian surat dan SOS di HP:

![Tab Surat pengurus](screenshots/26-app-pengurus-surat.png)

![Tab Darurat pengurus](screenshots/27-app-pengurus-darurat.png)

### D.1 Tanda tangan (wajib sebelum TTD surat)

**Setting → Tanda tangan** (dashboard) atau tab **Akun** (aplikasi): unggah PNG atau gambar di kanvas. Tanpa TTD tersimpan, tombol sahkan surat ditolak.

![Setting tanda tangan digital](screenshots/11-dashboard-ttd.png)

### D.2 Menyetujui pendaftaran

Dashboard → **Master Data Warga** → panel pendaftaran baru.

1. Pastikan orangnya warga RT Anda (telepon / cek alamat).
2. **Setujui** atau **Tolak** dengan alasan.
3. Tanda cocok dengan data RW berarti NIK sudah ada di catatan pengurus. Jangan menimpa No. HP sembarangan.

Warga yang disetujui langsung bisa surat dan SOS. Yang ditolak mendapat alasan.

### D.3 Data warga

![Master Data Warga di dashboard](screenshots/04-dashboard-warga.png)

- **Daftarkan warga**: untuk yang tidak bisa daftar sendiri. Bisa sekaligus dibuatkan akun. Password awal wajib diganti warga.
- **Import Excel**: banyak KK sekaligus. Cek hasil gagal di laporan impor.
- Buka KK untuk ubah data. **Lihat foto KTP** baru menampilkan gambar; setiap buka dicatat.
- **Reset password**: permintaan “lupa password” dari aplikasi muncul di panel atas Data Warga. Beri password sementara, sampaikan ke warga, warga wajib ganti saat masuk.

Nama / NIK / No. HP yang salah diubah dari sini, bukan disuruh daftar ulang.

### D.4 TTD surat

![Antrian Approval Surat](screenshots/03-dashboard-surat.png)

1. **Approval Surat** (dashboard) atau tab **Surat** (aplikasi).
2. Periksa isian, lampiran, atau PDF sumber.
3. **Setujui & TTD**, **Minta revisi** (tulis apa yang kurang), atau **Tolak** (wajib alasan).
4. Surat template RW: TTD menempel di slot surat. Surat PDF eksternal: geser posisi TTD di halaman, lalu sahkan.

Revisi dari RT mengembalikan ke warga. Revisi dari RW mengembalikan ke RT (bukan langsung ke warga), kecuali alur “RW saja”.

### D.5 Pengaduan

Buka laporan → **Proses** (catatan) → **Tandai selesai** dengan foto bukti, atau **Tolak** dengan alasan. Warga mendapat setiap langkah.

Hanya pengurus RT (dengan izin `tangani pengaduan`) yang memproses. RW melihat, tidak memproses.

### D.6 Pengumuman RT

![Form Warta dan Edaran](screenshots/08-dashboard-pengumuman.png)

**Warta & Edaran → Buat**. Pengumuman RT hanya diterima warga RT Anda. Izin kirim biasanya ada di Ketua dan Sekretaris RT, atau Staf yang diberi izin. Pengurus RW bisa kirim ke semua RT atau RT tertentu (tombol **Semua RT** / **Pilih RT**).

### D.7 Darurat di RT

![Insiden dan Darurat SOS](screenshots/05-dashboard-darurat.png)

SOS di RT Anda: **Saya tangani** lalu **Tandai selesai**. Kejadian RT lain tidak bisa Anda klaim.

Banner merah di dashboard muncul selama tab terbuka. Aktifkan notifikasi browser.

### D.8 Khusus Ketua RT: pengurus RT

Ketua RW melihat susunan semua RT di **Kelola Admin RT**. Ketua RT, dari menu **Pengurus RT**, membuat Sekretaris, Bendahara, dan Staf RT-nya. Untuk Staf, centang izin satu per satu. Akun Ketua RT dibuat atau diganti Ketua RW, bukan dari menu Ketua RT.

![Kelola Admin RT](screenshots/09-dashboard-admin-rt.png)

### D.9 Khusus Bendahara RT: tagihan RW

Ini **bukan** iuran per KK di HP warga.

1. Dashboard → **Tagihan dari RW**.
2. Lihat tagihan per bulan (iuran per KK × jumlah KK aktif, atau nominal tetap, tergantung skema RW).
3. **Kirim pembayaran**: pilih bulan, metode transfer/tunai, unggah bukti.
4. Status **Menunggu verifikasi**. Ditolak: baca alasan, kirim ulang.

Tunggakan bulan lama bisa dibayar sekaligus. Jangan bayar lewat tab Iuran di aplikasi warga.

---

## E. Pengurus RW

### E.1 Ketua RW

Melihat semua menu dashboard. Bisa mengerjakan tugas PIC, Sekretaris, dan Bendahara bila perlu.

![Overview Ketua RW](screenshots/02-dashboard-overview.png)

**Hari pertama**

1. Masuk dashboard dengan username.
2. Ganti password.
3. **Setting → Profil RW**: nama RW, kelurahan, kop, rekening tujuan transfer RT.
4. **Setting → Tanda tangan**: TTD Ketua, format nomor surat, cap RW.
5. **Setting → Wilayah & RT**: daftar RT.
6. **Kelola Admin RT**: Ketua tiap RT.
7. **Setting → Akun Admin RW**: Sekretaris, Bendahara, PIC Keamanan.
8. **Template Surat**: unggah .docx (penanda `[nama]`, `[nik]`, `[alamat]`, …) atau buat di editor. Hanya template **aktif** yang muncul di aplikasi warga.
9. Aktifkan notifikasi browser.

**Surat**

- Satu per satu, atau **TTD semua** untuk yang sudah diperiksa. Dialog menampilkan daftar sebelum Anda mengonfirmasi.
- Alur RT+RW: menunggu RT dulu. Alur RT saja selesai di RT. Alur RW saja langsung ke RW.

**Darurat dan satpam**

Sama dengan PIC: kelola akun satpam, jadwal, tangani SOS semua RT. Lihat [Bagian F](#f-pic-keamanan-rw) dan buku PIC.

**Keuangan**

Boleh masuk menu Bendahara. Biasanya didelegasikan.

### E.2 Sekretaris RW

Tugas: periksa kelengkapan surat dan sahkan **atas nama Ketua RW**. Keterangan “a.n. Ketua RW” tercetak otomatis.

| Ada | Tidak ada |
| --- | --- |
| Surat, Data Warga (tanpa NIK lengkap & foto KTP), Pengumuman, Darurat, Setting (TTD sendiri, notifikasi, akun) | Keuangan, template surat, cap RW, akun Admin RW, kelola satpam / jadwal |

Di aplikasi: tab **Surat**, **Info**, **Darurat**, **Akun**.

Data warga: lihat saja. Jangan janji “saya reset password”: itu RT.

### E.3 Bendahara RW

Tugas: iuran setoran RT, verifikasi bukti, kas RW, laporan.

| Ada | Tidak ada |
| --- | --- |
| Keuangan, Darurat, Setting (notifikasi, akun) | Surat, pengumuman, data KK, jadwal satpam |

Di aplikasi: **Darurat** dan **Akun**. Uang **hanya** di dashboard.

![Rekap Billing dan Kas RW](screenshots/07-dashboard-keuangan.png)

**Iuran**

- **Per KK**: item (kebersihan, keamanan, operasional, …) × jumlah KK aktif tiap RT. Nominal item boleh beda per RT.
- **Nominal tetap per RT**.
- Jadwal: bulanan, tahunan, atau sekali bayar.

Tabel status: lunas / menunggak per RT per bulan.

**Verifikasi**

Cocokkan bukti dengan mutasi atau uang masuk. **Setujui** (lunas, masuk kas hari itu) atau **Tolak** dengan alasan. Setoran tunai yang Anda terima langsung: **Catat setoran**.

**Kas dan laporan**

Pemasukan/pengeluaran lain plus bukti. **Export Excel** / **Cetak PDF**. **Tutup buku** mengunci bulan yang sudah selesai. Rekening tujuan transfer RT di halaman Keuangan.

---

## F. PIC Keamanan RW

PIC adalah pengurus RW, **bukan** satpam. Ditunjuk Ketua RW di **Setting → Akun Admin RW**, jabatan **PIC Keamanan RW**.

Tugas: orang (akun satpam), waktu (jadwal jaga), sinyal (SOS se-RW).

Bukan tugas PIC: surat, keuangan, KK, pengumuman, pengaduan, CCTV.

Dashboard: **Insiden & Darurat SOS**, **Satpam & Jadwal Jaga**, **Setting**. Tidak ada Overview; itu benar.

![Satpam dan Jadwal Jaga](screenshots/06-dashboard-satpam.png)

Aplikasi: tab **Darurat**, **Jadwal** (semua satpam, 14 hari), **Akun**. PIC boleh masuk dashboard. Satpam tidak.

Ritme, form satpam, salin minggu, dan eskalasi lapangan: baca **[Buku Panduan PIC Keamanan](panduan-pic-keamanan.md)** (latihan 5 menit untuk satpam baru ada di sana).

Ringkas:

1. Tambah satpam: nama + No. HP (nomor ini yang dihubungi warga) + password awal, sampaikan privat.
2. Isi kalender minggu, atau **Salin minggu lalu**. Satu orang tidak boleh bentrok jam. Maksimal 24 jam per tugas. `22.00-06.00 (+1)` = lintas hari.
3. SOS Aktif: **Saya tangani** (satu penangan per kejadian) → lapangan → **Tandai selesai**. Catatan PIC boleh kosong; satpam wajib isi.
4. Satpam nonaktif: langsung hilang dari Beranda warga, meski namanya masih di kalender.

---

## G. Dua akun di satu HP

Satu HP boleh menyimpan sesi **warga** dan sesi **pengurus/satpam** sekaligus.

| Dari | Aksi |
| --- | --- |
| Akun pengurus / satpam | **Buka aplikasi warga** atau **Hubungkan akun warga** (login HP/NIK keluarga) |
| Akun warga | **Buka mode pengurus** / **Buka mode satpam**, atau **Masuk sebagai pengurus RT/RW** |

Tombol darurat keluarga memakai sesi warga. Tugas jaga / TTD memakai sesi staf. Jangan campur: SOS atas nama jabatan (pengurus di lapangan) ditulis lokasi manual karena akun pengurus tidak punya alamat KK.

Keluar dari satu sesi tidak otomatis mengeluarkan yang lain, kecuali Anda memang keluar dari sesi itu.

---

## H. Alur lintas peran

### H.1 Surat template

Warga (KK lengkap) mengajukan → RT periksa & TTD (kecuali alur RW saja) → RW periksa & TTD (kecuali alur RT saja) → warga unduh.

Sekretaris RW boleh sahkan a.n. Ketua. Revisi mundur satu tangga.

### H.2 Surat PDF eksternal

Warga unggah PDF → pengurus geser TTD di halaman → sahkan → warga unduh PDF yang sudah ditandatangani. Isi formulir tidak diubah sistem.

### H.3 SOS

Pelapor tekan Darurat → notifikasi ke pengurus, satpam, warga RW (kecuali pelapor) → satpam yang **sedang jaga** atau pengurus berwenang menekan **Saya tangani** → telepon pelapor → lapangan → **Tandai selesai**.

| Aksi | Ketua/PIC/pengurus RW | Pengurus RT | Satpam | Pelapor |
| --- | --- | --- | --- | --- |
| Kirim SOS | Ya | Ya | Ya | Ya |
| Batalkan milik sendiri | Ya | Ya | Ya | Ya |
| Saya tangani milik orang | Semua RT | RT-nya | Hanya saat bertugas | Tidak |
| Tandai selesai | Semua RT | RT-nya | Hanya saat bertugas | Tidak |

Sistem tidak mengirim “selesai” otomatis ke pelapor. Kabari langsung.

### H.4 Uang RT → RW

Bendahara RW membuat iuran → Bendahara RT lihat tagihan → kirim bukti → Bendahara RW verifikasi → kas. Warga **tidak** membayar lewat aplikasi.

---

## I. Yang belum bisa dipakai

Sampaikan ini apa adanya ke warga dan pengurus. Jangan dijanjikan “sudah ada di HP”.

| Tampilan | Status |
| --- | --- |
| Tab **Iuran** di aplikasi warga | Pratinjau. Tidak bisa bayar atau unggah bukti |
| **Verifikasi billing** / **Buku data warga** di aplikasi pengurus | Pratinjau. Pakai dashboard |
| **Pusat Komando CCTV** | Belum live. Tidak ada rekaman dari aplikasi |
| Iuran per KK di HP warga | Tidak ada. Model uang yang hidup: setoran RT ke kas RW |
| Penugasan satpam ke satu SOS tertentu | Tidak ada. Yang klaim: satpam jaga atau pengurus |

---

## J. Bila tersendat

| Gejala | Penyebab yang sering | Perbaikan |
| --- | --- | --- |
| Warga “password salah” padahal baru direset | Masuk pakai NIK tersamar, bukan No. HP | Masuk dengan No. WhatsApp |
| Warga tidak bisa ajukan surat | Belum disetujui, atau KK/KTP belum lengkap | Cek status di Beranda; lengkapi; minta RT setujui |
| Data KK tidak bisa diedit | NIK sudah diklaim catatan pengurus (`terkunci`) | Tunggu persetujuan RT; salah data: RT yang ubah |
| Satpam ditolak di browser | Memang hanya aplikasi | Rewwin, chip Satpam, No. HP |
| Satpam tidak bisa **Saya tangani** | Di luar jam jaga, atau akun nonaktif | PIC cek **Bertugas sekarang** |
| Warga tidak lihat satpam di Beranda | Tidak ada shift yang mencakup RT itu sekarang | PIC isi jadwal; cek Semua RT vs RT tertentu |
| “Sudah terjadwal …” saat simpan jaga | Jam tumpang tindih orang yang sama | Geser jam atau ganti orang |
| Surat tidak bisa TTD | Belum ada gambar tanda tangan | Setting / Akun → buat TTD |
| PDF ditolak | Ada kata sandi, bukan PDF, atau > 10 MB / 20 halaman | Simpan ulang tanpa proteksi |
| Pengurus tidak dapat notifikasi | Izin HP/browser ditolak, atau belum ganti password awal | Izinkan notifikasi; selesaikan ganti password |
| Menu Surat tampil di akun PIC | Jabatan bukan PIC Keamanan | Ketua RW perbaiki jabatan |
| Tab Iuran tidak bisa diklik unggah | Belum diluncurkan | Bayar lewat Bendahara RT di dashboard |
| Banner darurat tidak muncul | Tab dashboard tertutup | Buka dashboard + notifikasi browser + HP |

Pesan “sesi berakhir”: masuk lagi. Mengganti password memang mengeluarkan perangkat lain.

---

## K. Checklist training

**Sebelum kumpul pengurus (Ketua RW)**

- [ ] Semua Ketua RT punya akun dan sudah ganti password.
- [ ] Sekretaris / Bendahara RW / PIC (bila ditunjuk) sudah dibuat.
- [ ] Template surat yang dipakai warga **aktif**.
- [ ] TTD Ketua RW dan cap (bila dipakai) tersimpan.
- [ ] Rekening tujuan setoran RT terisi.
- [ ] Minimal satu satpam + satu shift uji, supaya Beranda warga tidak kosong.

**Sesi warga (15 menit)**

- [ ] Daftar atau masuk No. HP, bukan NIK kalau bingung.
- [ ] Lengkapi KK + KTP.
- [ ] Ajukan satu surat uji **dan** satu PDF uji (bila alur Disdukcapil dipakai).
- [ ] Lihat kartu satpam (bila ada yang jaga).
- [ ] Jangan uji SOS di jam ramai tanpa pengumuman; atau uji lalu **Batalkan**.

**Sesi RT (20 menit)**

- [ ] Setujui satu pendaftaran.
- [ ] TTD satu surat template + satu PDF.
- [ ] Proses satu pengaduan sampai selesai.
- [ ] Bendahara RT: buka Tagihan dari RW (tanpa wajib bayar di sesi).

**Sesi RW (20 menit)**

- [ ] Sekretaris: sahkan a.n. Ketua.
- [ ] Bendahara: lihat skema iuran (tanpa tutup buku sembarangan).
- [ ] PIC: tambah satpam uji, isi satu shift, briefing 5 menit (buku PIC bagian 9).

**Setelah training**

- [ ] Hapus surat/SOS uji bila tidak ingin tampil di hari operasional (minta Arikaiva bila perlu dikosongkan massal).
- [ ] Jangan bagikan password awal di grup WhatsApp.

---

## L. Istilah di layar

| Di layar | Artinya |
| --- | --- |
| Rewwin | Nama aplikasi HP |
| Dashboard | Situs pengurus di localhost |
| Menunggu TTD RT / RW | Surat masih di tangga itu |
| TTD dokumen PDF | Form luar (Disdukcapil dsb.), bukan template RW |
| a.n. Ketua RW | Sekretaris RW mengesahkan atas nama Ketua |
| Aktif / Ditangani / Selesai / Dibatalkan | Status SOS |
| Saya tangani | Klaim sebagai penangan. Satu orang per kejadian |
| Bertugas sekarang | Satpam dengan jam mulai ≤ sekarang < jam selesai, akun aktif |
| Tagihan dari RW | Setoran RT ke kas RW, bukan iuran di HP warga |
| Panel Satpam | Mode aplikasi untuk akun satpam |
| Panel Pengurus | Mode aplikasi untuk RT/RW/PIC |

---

**Pemilik dokumen:** Ketua RW  
**Pemakai:** pengurus RT/RW, PIC, satpam, warga (bahan sosialisasi)  
**Pendamping:** Arikaiva  
**Dokumen terkait:** [PIC Keamanan](panduan-pic-keamanan.md) · [Skenario UAT](skenario-uat.md)
