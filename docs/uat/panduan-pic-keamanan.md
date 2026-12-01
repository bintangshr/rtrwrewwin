# Buku Panduan PIC Keamanan RW

**Sistem Digital RW 08 Rewwin**  
Bahan training operasional. Versi 1.0 · 21 Oktober 2026

Buku ini untuk **PIC Keamanan RW**: orang yang ditunjuk Ketua RW untuk mengatur satpam, jadwal jaga, dan insiden darurat. Cukup baca buku ini untuk operasi harian kamtibmas. Manual semua peran (warga, satpam, RT, RW) ada di [panduan-pengguna.md](panduan-pengguna.md).

| Item | Nilai |
| --- | --- |
| Dashboard | `http://localhost:5173` |
| Aplikasi HP | Rewwin (Android) |
| Login PIC | username + password di dashboard, atau No. HP di aplikasi |
| Login satpam | **hanya** aplikasi Rewwin, pakai No. HP. Dashboard ditolak. |
| Zona waktu | WIB |

---

## 1. Maksud jabatan

PIC Keamanan RW adalah pengurus RW, bukan satpam.

Tugas Anda tiga:

1. **Orang.** Buat, nonaktifkan, atau hapus akun satpam. Atur password bila satpam lupa.
2. **Waktu.** Susun siapa jaga kapan, di RT mana. Warga hanya melihat satpam yang sedang bertugas.
3. **Sinyal darurat.** Pantau SOS se-RW. Tekan **Saya tangani**, lalu **Tandai selesai** setelah lapangan aman.

Yang **bukan** tugas PIC di sistem ini: surat warga, keuangan, data KK, pengumuman, pengaduan, dan CCTV. Menu itu tidak tampil. Bila warga minta surat atau iuran, arahkan ke pengurus RT/RW yang berwenang.

> Darurat di aplikasi **bukan** pengganti 112, pemadam, atau ambulans. Untuk nyawa atau kebakaran, telepon layanan resmi dulu, baru pakai Rewwin supaya warga lain tahu.

---

## 2. Siapa mengerjakan apa

| Peran | Dashboard | Aplikasi Rewwin | Darurat | Jadwal satpam |
| --- | --- | --- | --- | --- |
| **PIC Keamanan RW** | Ya. Menu Satpam, Darurat, Setting | Ya. Tab Darurat, Jadwal, Akun | Tangani & selesaikan semua RT | Buat / ubah / salin minggu |
| **Ketua RW** | Semua menu, termasuk Satpam | Semua tab pengurus | Sama seperti PIC | Sama seperti PIC |
| **Satpam** | Tidak. Pesan: akun hanya di aplikasi | Ya. Tab Darurat, Jadwal, Akun | Hanya saat **sedang bertugas** | Lihat jadwal sendiri. Tidak bisa mengubah |
| **Pengurus RT** | Menu RT-nya | Tab sesuai izin | Hanya kejadian di RT-nya | Tidak |
| **Warga (disetujui)** | Tidak | Ya | Kirim SOS, batalkan milik sendiri | Lihat kartu satpam bertugas di Beranda |

Ketua RW tetap bisa mengerjakan semua tugas PIC. PIC tidak menggantikan Ketua; PIC memegang operasi harian kamtibmas.

---

## 3. Hari pertama

Akun PIC dibuat Ketua RW di **Setting → Akun Admin RW**, jabatan **PIC Keamanan RW**.

### 3.1 Masuk dashboard

1. Buka `http://localhost:5173`.
2. Masuk dengan username dan password awal dari Ketua RW.
3. Ganti password (minimal 8 karakter, ada huruf dan angka, jangan kata yang mudah ditebak).
4. Setelah masuk, Anda langsung ke **Satpam & Jadwal Jaga** (bukan Ringkasan). Itu benar: PIC tidak punya halaman Overview.

Menu yang harus ada:

- **Insiden & Darurat SOS**
- **Satpam & Jadwal Jaga**
- **Setting** (Notifikasi, Akun)

Bila menu Surat atau Keuangan tampil, akun Anda belum berjabatan PIC. Hubungi Ketua RW.

### 3.2 Masuk aplikasi

1. Buka Rewwin → **Masuk sebagai pengurus** (bukan daftar warga).
2. Isi No. HP yang terdaftar di akun PIC, lalu password.
3. Tab yang tampil: **Darurat**, **Jadwal**, **Akun**.
4. Judul panel: **Panel Pengurus**, label jabatan **PIC Keamanan RW**.

PIC **boleh** masuk dashboard dan aplikasi. Satpam **hanya** aplikasi.

### 3.3 Aktifkan notifikasi

- **Dashboard:** Setting → Notifikasi → izinkan notifikasi browser. Banner darurat merah tetap muncul selama tab dashboard terbuka.
- **HP:** izinkan notifikasi Rewwin. Tanpa ini, jadwal baru dan SOS tidak berbunyi saat HP terkunci.

---

## 4. Ritme kerja

| Kapan | Yang dikerjakan |
| --- | --- |
| Setiap hari, pagi | Cek kartu **Bertugas sekarang**. Ada nama, jam, RT, dan nomor yang bisa dihubungi. |
| Setiap hari | Cek **Darurat**: tidak boleh ada status Aktif yang tidak ditangani. |
| Awal minggu | Susun atau **Salin minggu lalu**. Pastikan tidak ada satpam aktif tanpa jadwal. |
| Saat ada SOS | HP atau dashboard: **Saya tangani** → telepon pelapor → lapangan → **Tandai selesai**. |
| Saat satpam cuti / sakit | Nonaktifkan atau alihkan tugas ke satpam lain. Jangan biarkan slot kosong tanpa kabar ke warga. |
| Saat satpam keluar | Hapus akun. Jadwal yang belum mulai ikut hilang. Riwayat jaga tetap ada. |

---

## 5. Mengelola akun satpam

Dashboard → **Satpam & Jadwal Jaga** → tab **Akun satpam**.

Satpam adalah pekerja keamanan, **bukan** akun warga. Mereka tidak melihat surat, iuran, atau data KK.

### 5.1 Tambah satpam

1. **Tambah satpam**.
2. Isi **Nama lengkap** dan **No. HP / WhatsApp**. Nomor ini dipakai login **dan** ditampilkan ke warga saat dia bertugas. Pastikan nomornya benar-benar dipegang satpam.
3. Password awal: minimal 8 karakter, ada huruf dan angka. Sampaikan langsung (tatap muka atau WhatsApp pribadi), jangan di grup.
4. Username opsional. Kosongkan saja: sistem membuat `satpam.08…` dari nomor HP.
5. Satpam **wajib ganti password** saat masuk pertama. Di daftar, barisnya bertanda **Belum ganti password awal** sampai dia ganti.

Setelah akun jadi, briefing satpam: masuk Rewwin dengan No. HP (bukan username dashboard), izinkan notifikasi, dan cek tab Jadwal.

### 5.2 Ubah data

**Aksi → Ubah data**: nama, No. HP, username. Ganti No. HP hanya bila SIM-nya benar-benar pindah. Warga menelpon nomor yang tersimpan.

### 5.3 Password lupa

**Aksi → Atur password baru.** Satpam langsung keluar dari semua HP, lalu wajib ganti password itu saat masuk lagi. Sampaikan password baru hanya ke orangnya.

### 5.4 Nonaktifkan

Pakai ini untuk cuti panjang, skorsing, atau menunggu kejelasan.

Akibatnya langsung:

- keluar dari aplikasi
- tidak menerima SOS
- **tidak tampil ke warga**, meski masih ada di jadwal

Aktifkan kembali bila dia kembali bertugas. Password terakhir tetap berlaku.

### 5.5 Hapus akun

Pakai ini bila orangnya tidak bekerja lagi.

- Jadwal yang **belum dimulai** ikut dibatalkan.
- Riwayat jaga dan darurat yang pernah ditangani **tetap tersimpan**.
- Jangan hapus hanya untuk ganti nomor HP: ubah data saja.

---

## 6. Menyusun jadwal jaga

Tab **Jadwal jaga**. Kalender minggu, Senin–Minggu, zona **WIB**.

### 6.1 Aturan yang harus diingat

- Satu tugas = satu satpam, jam mulai–selesai, wilayah (satu atau beberapa RT, atau semua RT).
- Satu satpam **tidak boleh** punya dua tugas yang jamnya tumpang tindih. Sistem menolak dengan pesan bentrok.
- Satu tugas **maksimal 24 jam**.
- Jam selesai **lebih kecil atau sama** dengan jam mulai artinya shift malam, selesai **besok**. Contoh: 22.00–06.00 tampil sebagai `22.00–06.00 (+1)`.
- Tugas yang **sudah selesai** menjadi riwayat. Tidak bisa diubah atau dihapus.
- Satpam yang **sedang bertugas** (jam mulai ≤ sekarang < jam selesai, akun aktif) tampil di Beranda warga RT yang dijaga, dan boleh menangani SOS **semua RT**.

Wilayah jaga menentukan **siapa yang dilihat warga**. Kewenangan tangani SOS untuk satpam yang bertugas berlaku se-RW, bukan hanya RT di jadwal.

### 6.2 Tambah tugas

1. **Tambah tugas**, atau tombol **+** di kolom hari.
2. Pilih satpam aktif.
3. Tanggal mulai, jam mulai, jam selesai (WIB).
4. Wilayah: **Semua RT**, atau pilih chip RT satu per satu.
5. Catatan opsional, maksimal 200 karakter (contoh: “bawa HT pos barat”).
6. Simpan. Satpam mendapat notifikasi **Jadwal jaga baru**.

Bila belum ada satpam aktif, form mengingatkan: tambah akun dulu di tab Akun satpam.

### 6.3 Ubah atau batalkan

Klik kartu tugas yang belum selesai.

- Ubah jam, RT, atau satpam. Satpam lama dan baru masing-masing dapat notifikasi.
- Batalkan tugas: satpam dapat notifikasi **Jadwal jaga dibatalkan**.

Tugas yang sudah lewat hanya bisa dilihat, tidak diubah.

### 6.4 Salin minggu lalu

Tombol **Salin minggu lalu**. Jam dan RT sama, tanggal digeser 7 hari.

Dilewati otomatis:

- satpam sudah nonaktif
- hasil salinan waktunya sudah lewat
- bentrok dengan jadwal yang sudah ada

Satpam dapat satu notifikasi berisi beberapa tugas baru, bukan satu notifikasi per baris.

### 6.5 Cek lubang jadwal

Di atas kalender: “Belum dijadwalkan: …” daftar satpam aktif tanpa tugas di minggu yang sedang dilihat. Itu peringatan, bukan error. Isi bila pos tidak boleh kosong.

Filter dropdown **Semua satpam** berguna untuk cek satu orang.

Kartu **Bertugas sekarang** di atas halaman diperbarui setiap menit. Nomor di kartu bisa ditekan untuk menelepon.

---

## 7. Menangani darurat

Warga (atau pengurus) menekan SOS. Semua KK se-RW dapat peringatan, kecuali KK pengirim. Pengurus dan satpam yang bertugas dapat di HP.

### 7.1 Status

| Status | Artinya | Tindakan PIC |
| --- | --- | --- |
| **Aktif** | Baru masuk, belum ada yang klaim | **Saya tangani** atau biarkan satpam jaga yang klaim |
| **Ditangani** | Sudah ada satu penangan | Lanjut lapangan, lalu **Tandai selesai** |
| **Selesai** | Ditutup pengurus/satpam | Selesai. Warga RW lain diberi tahu |
| **Dibatalkan** | Pengirim salah tekan | Tidak perlu ditindak. Warga lain sudah diberi tahu batal |

Satu peringatan hanya punya **satu** penangan. Yang sudah diklaim orang lain tidak bisa diklaim ulang.

### 7.2 Di dashboard

Menu **Insiden & Darurat SOS**.

Selama dashboard terbuka, SOS baru muncul sebagai **banner merah** di semua halaman. Jangan andalkan banner saja: aktifkan notifikasi browser.

Alur:

1. Buka baris yang **Aktif**.
2. Baca jenis (kesehatan, kebakaran, maling, lainnya), nama, RT, alamat atau lokasi, No. HP.
3. **Saya tangani.** Pengirim dan petugas lain diberi tahu bahwa Anda menuju lokasi.
4. Telepon atau WhatsApp pelapor. Koordinasikan dengan satpam yang sedang jaga (nomor di kartu Bertugas sekarang).
5. Setelah lapangan aman: **Tandai selesai**. Catatan opsional (maks. 300 karakter), contoh: “sudah dibantu satpam pos barat”.
6. Sistem **tidak** mengirim kabar selesai ke pengirim secara otomatis. Kabari pelapor langsung.

PIC sebagai pengurus RW boleh menangani SOS **semua RT**, tidak tergantung jadwal jaga.

Bila **Anda** yang mengirim SOS atas nama jabatan, Anda hanya boleh **Batalkan**, bukan menangani milik sendiri.

### 7.3 Di aplikasi

Tab **Darurat**.

- Kartu kirim SOS: pakai bila PIC di lapangan dan perlu sinyal ke seluruh RW (tulis lokasi, karena akun pengurus tidak punya alamat KK).
- Daftar peringatan se-RW. Buka detail → **Saya tangani** → **Tandai selesai**.
- Catatan selesai untuk PIC boleh kosong. (Satpam wajib isi catatan minimal 3 karakter.)

### 7.4 Siapa boleh apa

| Aksi | PIC / Ketua RW | Pengurus RT | Satpam | Pengirim |
| --- | --- | --- | --- | --- |
| Kirim SOS | Ya | Ya | Ya | Ya (warga) |
| Batalkan milik sendiri | Ya | Ya | Ya | Ya |
| Saya tangani milik orang lain | Semua RT | Hanya RT-nya | Hanya saat bertugas | Tidak |
| Tandai selesai | Semua RT | Hanya RT-nya | Hanya saat bertugas | Tidak |

Satpam di luar jam jaga melihat daftar, tetapi tombol tangani tidak aktif.

---

## 8. Aplikasi: yang PIC lihat

| Tab | Isi |
| --- | --- |
| **Darurat** | SOS se-RW. Kirim, tangani, selesaikan. |
| **Jadwal** | Judul **Jadwal jaga satpam**. Semua tugas 14 hari ke depan. Ubah tetap di dashboard. |
| **Akun** | Profil pengurus, tanda tangan (boleh diisi tapi PIC tidak menandatangani surat), tautan akun warga bila Anda juga warga, ganti password, dashboard web, keluar. |

PIC **bukan** satpam: aplikasi tidak memanggil “status jaga saya”. Yang tampil adalah jadwal seluruh satpam.

Bila HP yang sama juga login warga: **Buka aplikasi warga** dari tab Akun. Tombol darurat keluarga memakai sesi warga, terpisah dari sesi PIC.

---

## 9. Briefing satpam (bahan lisan, 5 menit)

Sampaikan ini saat akun baru dibuat.

1. Unduh Rewwin. Jangan buka dashboard web: akun satpam ditolak di browser.
2. Masuk dengan **No. HP** dan password awal. Langsung ganti password.
3. Izinkan notifikasi.
4. Tab **Jadwal**: itu jam jaga Anda. Notifikasi datang saat PIC menambah, mengubah, atau membatalkan tugas.
5. Saat jam jaga berjalan, nama dan nomor Anda tampil di Beranda warga RT yang Anda jaga. Warga bisa menelepon atau WhatsApp.
6. Tab **Darurat**: tombol **Saya tangani** hanya hidup saat Anda bertugas. Saat menutup kejadian, **wajib tulis catatan** (minimal 3 huruf).
7. Salah tekan SOS sendiri: buka peringatan itu, **Batalkan**.
8. Lupa password: hubungi PIC, jangan coba dashboard.

PIC tidak perlu (dan tidak bisa) membuat akun satpam lewat aplikasi. Semua akun satpam dari dashboard.

---

## 10. Yang dilihat warga

Warga yang **sudah disetujui RT**:

- Kartu satpam bertugas di **Beranda**, sesuai RT warga itu. Nama, jam, RT, tombol telepon / WhatsApp.
- Layar **Satpam** (`/satpam`) daftar yang sama.
- SOS dari tombol darurat.

Warga **belum disetujui** tidak melihat satpam dan tidak bisa kirim SOS.

Bila kartu Beranda kosong: tidak ada satpam aktif yang jadwalnya mencakup RT itu pada jam ini. Itu sinyal untuk PIC, bukan bug aplikasi.

---

## 11. Notifikasi

| Jenis | Penerima | Kapan |
| --- | --- | --- |
| SOS baru | Pengurus + satpam (push) dan semua KK se-RW kecuali pengirim | Warga/pengurus menekan darurat |
| Sedang ditangani | Pengirim + petugas lain | Seseorang menekan **Saya tangani** |
| Selesai | Warga RW lain (bukan otomatis ke pengirim) | **Tandai selesai** |
| Dibatalkan | Warga RW lain | Pengirim membatalkan |
| Jadwal baru / diubah / dibatalkan | Satpam yang bersangkutan | PIC menyimpan atau menyalin jadwal |

PIC mengandalkan: notifikasi HP Rewwin, notifikasi browser dashboard, dan banner merah. Ketiganya dilengkapi, bukan diganti satu sama lain.

---

## 12. Akun PIC

**Setting → Akun** (dashboard) atau tab **Akun** (aplikasi):

- Ganti password. Mengganti password mengeluarkan akun Anda dari perangkat lain.
- Keluar setelah memakai komputer bersama.
- PIC tidak mengatur template surat, cap RW, atau akun Admin RW. Itu Ketua RW.

Lupa password PIC: hubungi Ketua RW. Tidak ada “lupa password” mandiri untuk pengurus seperti warga.

---

## 13. Eskalasi

| Situasi | Tindakan |
| --- | --- |
| Nyawa terancam, kebakaran, kekerasan | 112 / pemadam / polisi dulu. Baru SOS di Rewwin. |
| SOS aktif > 5 menit tanpa penangan | PIC klaim sendiri, telepon pelapor, telepon satpam jaga. |
| Satpam jaga tidak angkat | Alihkan: PIC klaim SOS, atau Hubungi satpam cadangan bila ada di jadwal tumpang (wilayah berbeda, jam sama: itu sah asal orangnya beda). |
| Tidak ada satpam bertugas | PIC atau Ketua RW yang tangani. Isi jadwal segera. |
| Nomor satpam di kartu salah | Ubah No. HP di Akun satpam. Jangan biarkan warga menelpon nomor mati. |
| Satpam kirim SOS di luar jam jaga | Sah. Tangani seperti SOS pengurus lain. |
| Komputer / HP PIC rusak | Ketua RW punya wewenang yang sama. Minta dia masuk dashboard. |

---

## 14. Bila tersendat

| Gejala | Penyebab yang sering | Perbaikan |
| --- | --- | --- |
| Satpam tidak bisa masuk dashboard | Memang dilarang | Pakai Rewwin, No. HP |
| Satpam tidak bisa tangani SOS | Di luar jam jaga, atau akun nonaktif | Cek **Bertugas sekarang**; aktifkan akun; perbaiki jam |
| Warga tidak lihat satpam | Tidak ada shift yang mencakup RT-nya sekarang, atau satpam nonaktif | Isi jadwal, cek **Semua RT** vs chip RT |
| “Sudah terjadwal …” saat simpan | Tumpang tindih jam orang yang sama | Geser jam atau pilih satpam lain |
| Tugas tidak bisa diubah | Sudah lewat jam selesai | Buat tugas baru. Riwayat dikunci |
| Salin minggu: 0 tugas | Minggu sumber kosong, atau semua dilewati | Cek alasan di toast (nonaktif / lewat / bentrok) |
| Menu Surat tampil di akun PIC | Jabatan bukan KEAMANAN | Ketua RW perbaiki jabatan |
| Banner darurat tidak muncul | Tab dashboard tertutup / notifikasi browser ditolak | Buka dashboard, izinkan notifikasi, pakai HP |
| Satpam masih “Belum ganti password awal” | Belum login pertama | Dampingi login di HP-nya |

---

## 15. Checklist

**Mingguan**

- [ ] Setiap slot malam dan siang terisi, atau sadar dikosongkan.
- [ ] Tidak ada satpam aktif tanpa jadwal, kecuali memang cadangan.
- [ ] Nomor HP satpam diuji (telepon atau WhatsApp).
- [ ] Tidak ada SOS **Aktif** atau **Ditangani** yang menggantung dari hari sebelumnya.

**Bulanan**

- [ ] Satpam yang sudah tidak kerja: nonaktif atau hapus.
- [ ] Password PIC diganti bila pernah terbagi di komputer pos.
- [ ] Briefing ulang satpam baru: login HP, notifikasi, catatan selesai.

**Saat serah terima PIC**

- [ ] Ketua RW sudah membuat akun PIC pengganti.
- [ ] Password akun lama diganti atau dinonaktifkan.
- [ ] Jadwal 14 hari ke depan sudah diisi.
- [ ] Daftar nomor satpam dicetak cadangan di pos jaga (selain aplikasi).

---

## 16. Istilah

| Istilah di layar | Artinya |
| --- | --- |
| PIC Keamanan RW | Jabatan pengurus RW (`KEAMANAN`). Bukan satpam. |
| Satpam | Akun `SECURITY`. Masuk hanya di Rewwin. |
| Bertugas sekarang | Shift dengan jam mulai ≤ sekarang < jam selesai, satpam aktif. |
| Semua RT | Satu tugas berlaku untuk seluruh RW. Warga semua RT melihat satpam itu. |
| Saya tangani | Klaim sebagai penangan. Status jadi Ditangani. |
| Tandai selesai | Tutup kejadian. Status Selesai. |
| APP_ONLY | Satpam ditolak di dashboard web. |

---

## 17. Yang sengaja belum ada

Jangan janjikan ini ke satpam atau warga:

- **CCTV live** masih bertanda segera.
- **Laporan kejadian keamanan** terpisah dari SOS (penugasan petugas, foto progres) belum ada. Yang ada: SOS sekali tekan + pengaduan warga (itu wewenang RT, bukan PIC).
- PIC **tidak** menugaskan satpam ke satu SOS tertentu. Satpam yang bertugas, atau PIC sendiri, yang menekan **Saya tangani**.

Buku ini mengikuti sistem yang berjalan di produksi. Bila menu baru muncul, Ketua RW / Arikaiva akan menambah addendum.

---

## 18. Alur ringkas

**Buat satpam**

Ketua RW menunjuk PIC → PIC tambah satpam → sampaikan HP + password awal → satpam masuk Rewwin → ganti password → izinkan notifikasi.

**Isi jaga**

PIC buka kalender minggu → Tambah tugas atau Salin minggu lalu → satpam dapat notifikasi → saat jam tiba, warga RT itu melihat namanya di Beranda.

**SOS**

Warga tekan Darurat → RW dapat sinyal → satpam jaga atau PIC tekan Saya tangani → telepon pelapor → lapangan → Tandai selesai → kabari pelapor langsung.

---

**Pemilik dokumen:** PIC Keamanan RW + Ketua RW  
**Pendamping teknis:** Arikaiva  
**Dokumen terkait:** [Panduan pemakaian semua peran](panduan-pengguna.md) · [Skenario UAT](skenario-uat.md)
