# Struktur User & Role — Sistem Digital RW 08 Rewwin

Dokumen acuan peran, hak akses, dan alur utama. Dipakai bersama oleh FE, Backend, dan QA.
Setiap peran ditulis dengan dua sisi: **apa yang boleh** dan **apa yang tidak boleh**. Status
"di sistem sekarang" mengacu ke kode `api/` di branch `fe_dev` per Oktober 2026.

> **Pembaruan 9 Okt 2026 (API v1.7, `main`):** iuran warga (IPL) dihapus dari aplikasi warga.
> Backend sudah menambah jabatan RW `SEKRETARIS` dan `BENDAHARA` di bawah `RW_ADMIN`
> (`api/src/lib/rbac.ts`), pemeriksaan surat tahap RW, serta keuangan RW dengan setoran RT ke RW
> per KK dan tagihan RW untuk RT (`billing.pay_rt`). Bagian di bawah yang menyebut "belum ada"
> untuk Sekretariat, Admin/Bendahara RW, dan billing RT → RW sudah tidak berlaku.

## Prinsip akses

1. **Seperlunya.** Setiap peran hanya melihat data yang dibutuhkan untuk tugasnya.
2. **Dibatasi wilayah.** Pengurus RT hanya melihat warga dan data di RT-nya sendiri.
3. **Menu tanpa izin disembunyikan**, bukan ditampilkan lalu dikunci.
4. **Akses data sensitif dicatat.** Membuka NIK lengkap, No. KK, foto KTP, dan rekaman CCTV masuk audit log.
5. **Akses teknis bukan akses data.** Technical Admin memegang server, bukan berarti boleh membuka data warga.
6. **CCTV adalah modul, bukan peran.** Aksesnya diberikan per peran, warga tidak mendapat akses secara default.

## Ringkasan status

| Peran | Di sistem sekarang | Dipakai lewat |
| --- | --- | --- |
| Warga | Ada, endpoint `/warga/*` | Aplikasi Flutter (`mobile/lib/`) |
| RT | Ada sebagai `RT_ADMIN` + jabatan `KETUA` / `SEKRETARIS` / `BENDAHARA` / `STAF` | Dashboard web (`dashboard/`) |
| RW / Pengurus RW | Ada sebagai `RW_ADMIN` | Dashboard web |
| Sekretariat RW | Belum ada | – |
| Admin / Bendahara RW | Belum ada (`RW_ADMIN` saat ini justru tidak melihat modul Keuangan) | – |
| Sie Keamanan / PIC | Belum ada (paling dekat: `STAF` RT dengan izin khusus) | – |
| Satpam / Petugas | Belum ada | – |
| Technical Admin (Arikaiva) | Di luar aplikasi: akses server, database, dan deployment | Server |

Dashboard web sudah menangani tugas RT dan RW yang API-nya tersedia: data warga dan persetujuan
pendaftaran, verifikasi dan TTD surat, pengaduan, pengumuman, keuangan RT, serta pengelolaan pengurus.
Halaman CCTV di dashboard masih memakai data contoh.

Rincian lanjutan:
- Rumus dan alur billing: [`billing-rt-rw.md`](billing-rt-rw.md)
- Kontrak API untuk peran baru, billing, keamanan, SOS, dan CCTV: [`api-contract-phase2.md`](api-contract-phase2.md)

---

## 1. Warga

**Boleh:**
- Masuk dan mengelola profil sendiri: data KK, anggota keluarga, foto KTP
- Mengajukan surat, mengisi form, dan melampirkan dokumen
- Melihat status pengajuan dan memperbaiki surat yang dikembalikan
- Mengunduh surat yang sudah terbit
- Membaca pengumuman RW dan RT-nya
- Mengirim kritik & saran
- Mengirim laporan keamanan
- Menekan SOS saat darurat

**Tidak boleh:** melihat data warga lain, CCTV, billing RT ke RW, atau data keuangan RT.

**Alur surat:** Warga → Verifikasi RT → Pengesahan RW → Surat terbit → Warga mengunduh

**Di sistem sekarang:** profil, KK, KTP, surat (ajukan, revisi, unduh), pengaduan, pengumuman,
dan notifikasi sudah jalan. Iuran tidak dibayar lewat aplikasi warga. Kritik & saran memakai modul Pengaduan. Laporan keamanan baru berupa
kategori `SECURITY` di Pengaduan, belum punya alur penugasan petugas. SOS belum ada.

## 2. RT

**Boleh:**
- Melihat data warga di RT-nya sendiri
- Memverifikasi pengajuan surat, mengembalikan untuk revisi, atau meneruskan ke RW
- Melihat tagihan RT ke RW, membayar, dan mengunggah bukti bayar
- Membaca pengumuman RW dan mengirim pengumuman untuk warga RT-nya
- Menangani laporan warga yang menjadi kewenangan RT

**Tidak boleh:** melihat warga RT lain, mengesahkan surat atas nama RW, atau mengubah akun Ketua RT
(itu wewenang Admin RW).

**Alur surat:** Warga → Verifikasi RT → RW

**Hak per jabatan (sudah ada di `api/src/lib/rbac.ts`):**

| Izin | Ketua | Sekretaris | Bendahara | Staf |
| --- | --- | --- | --- | --- |
| TTD / verifikasi surat (`letter.sign_rt`) | ✓ | ✓ | – | diatur Ketua |
| Kelola keuangan RT (`finance.manage`) | ✓ | – | ✓ | diatur Ketua |
| Tanggapi pengaduan (`complaint.handle`) | ✓ | ✓ | – | diatur Ketua |
| Lihat CCTV wilayahnya (`cctv.view_rt`) | ✓ | ✓ | ✓ | diatur Ketua |
| Kirim pengumuman RT (`announcement.send_rt`) | ✓ | ✓ | – | diatur Ketua |
| Kelola data warga & lihat NIK lengkap | ✓ | ✓ | – | – |
| Kelola pengurus RT | ✓ | – | – | – |

Semua izin di atas tetap dibatasi oleh batas izin yang diatur Admin RW untuk tiap RT.

**Di sistem sekarang:** verifikasi surat, data warga, pengaduan, pengumuman, dan tagihan RW untuk RT
(setoran per KK, dibayar Bendahara RT lewat izin `billing.pay_rt`) sudah ada di dashboard.

## 3. RW / Pengurus RW

**Boleh:**
- Melihat surat yang sudah diverifikasi RT, lalu mengesahkan, menolak, atau meminta revisi
- Melihat seluruh data dan aktivitas sesuai kewenangan RW
- Memantau billing semua RT, pembayaran, dan tunggakan
- Mengelola pengumuman RW
- Memantau kritik & saran, laporan keamanan, SOS, dan CCTV

**Alur surat:** Warga → RT → RW → Surat selesai

**Di sistem sekarang:** pengesahan surat, template surat, data warga semua RT, pengumuman, pengaduan,
pengurus RT, dan pengaturan sudah ada. Model `Camera` sudah ada, tapi endpoint CCTV belum.
Pemantauan billing belum bisa karena billing RT ke RW belum dibuat, dan `RW_ADMIN` saat ini
sengaja tidak melihat modul Keuangan RT.

## 4. Sekretariat RW

Akses administratif sesuai tugas yang diberikan RW:
- Membantu administrasi surat
- Melihat dan memproses data administratif sesuai kewenangan
- Membantu mengelola pengumuman
- Membantu dokumentasi dan administrasi RW

**Catatan:** Sekretariat tidak otomatis mendapat akses Admin atau Bendahara. Hak aksesnya dipilih
per tugas, sama seperti jabatan Staf di tingkat RT.

**Di sistem sekarang:** belum ada. Usulan: tambahkan jabatan di bawah RW dengan izin granular
(`letter.process_rw`, `announcement.send_rw`, `household.view`), bukan peran baru dengan akses penuh.

## 5. Admin / Bendahara RW

**Boleh:**
- Mengelola master data sesuai kewenangan
- Membuat (generate) billing RT ke RW, mengatur periode dan nominal sesuai kebijakan RW
- Melihat pembayaran, memverifikasi bukti bayar, dan memantau tunggakan
- Membuat laporan billing dan pembayaran
- Membuka dashboard administrasi dan keuangan

**Tidak boleh:** mengakses CCTV, karena tidak dibutuhkan untuk tugasnya.

**Alur billing:** RW/Admin → Generate billing → RT → Pembayaran → Verifikasi Admin/Bendahara → Lunas

**Di sistem sekarang:** belum ada. Pola IPL warga yang sudah jalan (tagihan, bukti transfer,
verifikasi, batal, tunggakan) bisa dipakai ulang untuk billing RT ke RW.

## 6. Sie Keamanan / PIC Keamanan

**Boleh:**
- Menerima dan memantau laporan keamanan serta SOS
- Melihat detail dan riwayat kejadian
- Menugaskan petugas dan mengubah status penanganan
- Memantau dan mengelola CCTV sesuai kewenangan

**Tidak boleh:** melihat data keuangan atau surat warga.

**Alur:** Warga → Laporan → Sie Keamanan/PIC → Petugas → Penanganan → Selesai

**Di sistem sekarang:** belum ada.

## 7. Satpam / Petugas Keamanan

**Boleh:**
- Menerima laporan keamanan dan SOS yang ditugaskan kepadanya
- Melihat detail kejadian yang diperlukan untuk penanganan
- Memperbarui status penanganan dan melaporkan kejadian selesai
- Memantau CCTV untuk operasional

**Tidak boleh:**
- Melihat data keuangan atau billing
- Melihat surat warga
- Membuka database warga secara keseluruhan
- Mengakses administrasi RW yang tidak berkaitan dengan keamanan

**Di sistem sekarang:** belum ada. Satpam sebaiknya hanya melihat nama, alamat, dan nomor HP pelapor
pada kejadian yang ditugaskan kepadanya, bukan NIK atau data KK.

## 8. CCTV (modul)

| Peran | Akses |
| --- | --- |
| RW / Pengurus | Pantau sesuai kewenangan |
| Sie Keamanan | Pantau dan kelola |
| Satpam | Pantau untuk operasional |
| RT | Pantau kamera di wilayahnya (`cctv.view_rt`) |
| Warga | Tidak ada akses secara default |
| Admin / Bendahara | Tidak ada akses |
| Technical Admin | Akses teknis untuk perawatan dan integrasi |

Integrasi mengikuti kemampuan perangkat/NVR dan jaringan di lapangan. Alamat RTSP disimpan
terenkripsi (`rtspUrlEnc`) dan tidak pernah dikirim mentah ke aplikasi.

## 9. Technical Admin (Arikaiva)

Untuk kebutuhan teknis: server, aplikasi, database, deployment, backup, monitoring,
troubleshooting, perawatan, dan konfigurasi keamanan.

Akses teknis dipakai untuk perawatan dan dukungan. Membuka data warga hanya boleh atas permintaan
pengurus untuk kasus tertentu, dan setiap aksesnya dicatat.

---

## Matriks akses per modul

`✓` penuh · `◐` terbatas pada wilayah, tugas, atau penugasan · `–` tidak ada akses

| Modul | Warga | RT | RW | Sekretariat RW | Admin/Bendahara | Sie Keamanan | Satpam | Tech Admin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Profil & KK sendiri | ✓ | – | – | – | – | – | – | – |
| Data warga | – | ◐ RT-nya | ✓ | ◐ | ◐ master data | – | – | ◐ teknis |
| Surat | ◐ milik sendiri | ◐ verifikasi | ✓ pengesahan | ◐ bantu proses | – | – | – | – |
| Billing RT → RW | – | ◐ tagihan RT-nya | ◐ pantau | – | ✓ | – | – | – |
| Pengumuman | ◐ baca | ◐ kirim ke RT-nya | ✓ | ◐ bantu kelola | – | – | – | – |
| Kritik & saran | ◐ kirim | ◐ kewenangan RT | ◐ pantau | – | – | – | – | – |
| Laporan keamanan | ◐ kirim | – | ◐ pantau | – | – | ✓ | ◐ ditugaskan | – |
| SOS | ◐ kirim | – | ◐ pantau | – | – | ✓ | ◐ ditugaskan | – |
| CCTV | – | ◐ wilayahnya | ◐ pantau | – | – | ✓ | ◐ operasional | ◐ teknis |
| Pengaturan & pengurus | – | ◐ pengurus RT (Ketua) | ✓ | – | – | – | – | ◐ teknis |

---

## Alur utama

### Surat

```
Warga mengajukan
  ↓
RT memverifikasi         → bisa dikembalikan ke warga untuk revisi
  ↓
RW mengesahkan           → bisa dikembalikan atau ditolak
  ↓
Surat terbit
  ↓
Warga mengunduh
```

Status di Backend: `WAIT_RT` → `WAIT_RW` → `SIGNED`, dengan cabang `REVISION_CITIZEN` dan `REJECTED`.
Jalur bisa `RT_RW` (default), `RT_ONLY`, atau `RW_ONLY` sesuai template surat.

### Billing RT → RW *(belum ada di Backend)*

```
RW/Admin membuat tagihan per periode
  ↓
RT menerima tagihan
  ↓
RT membayar dan mengunggah bukti
  ↓
Admin/Bendahara memverifikasi
  ↓
Lunas
```

### Pengumuman

```
RT / RW menulis pengumuman  →  Warga sesuai jangkauan (satu RT atau seluruh RW)
```

### Kritik & saran

```
Warga mengirim  →  RT/RW sesuai routing  →  Ditangani  →  Selesai
```

Status di Backend: `NEW` → `IN_PROGRESS` → `DONE` atau `REJECTED`.

### Laporan keamanan *(belum ada di Backend)*

```
Warga melapor  →  Sie Keamanan/PIC  →  Satpam/Petugas  →  Penanganan  →  Selesai
```

### SOS *(belum ada di Backend)*

```
Warga menekan SOS  →  Security/PIC  →  Satpam/Petugas  →  Penanganan  →  Ditutup
```

SOS butuh notifikasi push yang langsung sampai (FCM) dan lokasi pelapor. Tanpa keduanya, SOS tidak
layak dirilis karena warga bisa mengira bantuan sedang datang padahal belum ada yang menerima.

### CCTV *(model ada, endpoint belum)*

```
Kamera / NVR  →  Jaringan & integrasi  →  Sistem Digital RW  →  Akses terbatas sesuai peran
```

---

## Yang perlu diputuskan

1. **Sekretariat RW dan Admin/Bendahara RW:** dibuat sebagai jabatan di bawah `RW_ADMIN` dengan izin
   granular (disarankan, sama seperti pola RT), atau sebagai peran terpisah?
2. **Sie Keamanan dan Satpam:** akun pengurus dengan izin keamanan, atau jenis akun baru yang login
   lewat aplikasi mobile? Satpam lebih praktis memakai HP daripada web admin.
3. **Billing RT → RW:** nominal per RT tetap, per jumlah KK, atau persentase dari IPL yang terkumpul?
4. **Routing kritik & saran:** ditentukan dari kategori, dipilih warga, atau dipilah dulu oleh RT?
5. **SOS:** siapa yang menerima di luar jam jaga, dan berapa lama sebelum diteruskan ke orang berikutnya?
6. **CCTV:** merek dan tipe NVR yang dipakai, apakah tersedia akses jaringan dari server, dan berapa
   lama rekaman disimpan?

## Urutan pengerjaan yang disarankan

1. Peran dan izin baru di Backend (jabatan RW, Sie Keamanan, Satpam) beserta audit log
2. Billing RT → RW, memakai ulang pola IPL
3. Laporan keamanan dan penugasan petugas
4. SOS, setelah FCM dan alur eskalasi siap
5. CCTV, setelah survei perangkat dan jaringan di lapangan

FE warga hanya menampilkan fitur yang endpoint-nya sudah ada. SOS, laporan keamanan, dan CCTV
masuk ke aplikasi setelah Backend siap, bukan lewat data contoh.
