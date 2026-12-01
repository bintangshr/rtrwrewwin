# Skenario UAT — Sistem Digital RW 08 Rewwin

Dipakai saat sesi UAT bersama pengurus RW (proposal §14). Setiap baris dijalankan oleh peran yang tertulis, lalu ditandai **Lulus**, **Gagal**, atau **Catatan**. Temuan dicatat di kolom terakhir dengan nomor skenario agar mudah ditelusuri.

## Persiapan

| Item | Isi |
|------|-----|
| Dashboard pengurus | `http://localhost:5173` (Chrome / Edge terbaru, laptop) |
| Aplikasi warga & pengurus | APK Rewwin terbaru di HP Android, atau PWA di Chrome HP |
| Akun uji | 1 Ketua RW, 1 Sekretaris RW, 1 Bendahara RW, 1 Ketua RT 01, 1 Sekretaris RT 01, 1 Bendahara RT 01, 2 KK warga RT 01 (satu sudah terdaftar, satu belum) |
| Data awal | Template surat "Surat Keterangan Domisili" aktif (alur RT → RW); tanda tangan Ketua RT 01 & Ketua RW sudah disimpan; 1 iuran setoran bulanan per KK |
| Dokumen pendukung | Foto KTP contoh (bukan KTP asli), file PDF ≤ 5 MB, foto JPG ≤ 5 MB |

Gunakan data contoh, bukan data warga asli. Semua akun uji dihapus atau dinonaktifkan setelah UAT.

---

## A. Warga (aplikasi HP)

| No | Langkah | Hasil yang diharapkan | Hasil |
|----|---------|-----------------------|-------|
| A-01 | Buka aplikasi → Daftar → isi nama, NIK, No. HP, RT 01, password → kirim | Muncul "Menunggu persetujuan pengurus RT". Fitur surat & pengaduan belum bisa dipakai | |
| A-02 | Login dengan No. HP & password yang salah 1×, lalu yang benar | Salah: pesan jelas tanpa membocorkan apakah nomor terdaftar. Benar: masuk ke Beranda | |
| A-03 | (setelah B-01 disetujui) Tarik ke bawah di Beranda | Status berubah menjadi aktif; muncul notifikasi "Pendaftaran disetujui" | |
| A-04 | Profil → Data keluarga → lengkapi KK, tambah anggota, urutkan anak | Tersimpan; urutan anak sesuai yang diatur | |
| A-05 | Profil → Foto KTP → ambil/unggah foto | Tersimpan; foto hanya terlihat oleh warga sendiri dan pengurus berwenang | |
| A-06 | Surat → Ajukan → pilih "Surat Keterangan Domisili" → isi isian & lampiran → kirim | Status "Menunggu RT"; muncul di riwayat | |
| A-07 | (setelah B-04 minta revisi) Buka surat → perbaiki → kirim ulang | Catatan revisi dari RT terlihat; status kembali "Menunggu RT" | |
| A-08 | (setelah D-03 TTD RW) Buka surat → Unduh | Notifikasi "Surat selesai" diterima; PDF terunduh dan berisi TTD RT & RW + nomor surat | |
| A-09 | Pengaduan → buat laporan kategori Kebersihan + 2 foto + lokasi → kirim | Status "Baru"; pelacak status tampil | |
| A-10 | (setelah B-06 & B-07) Buka pengaduan | Riwayat proses & foto bukti dari pengurus tampil di urutan yang benar | |
| A-11 | Pengumuman → buka pengumuman dari RT & RW | Hanya pengumuman untuk RT 01 / seluruh RW yang terlihat | |
| A-12 | Darurat → pilih "Kebakaran" → konfirmasi kirim | Peringatan terkirim; pengurus menerima (lihat D-08). Warga lain se-RW menerima notifikasi darurat | |
| A-13 | Darurat → batalkan peringatan yang baru dikirim | Status "Dibatalkan"; banner di dashboard hilang | |
| A-14 | Lupa password → masukkan No. HP | Pesan "Permintaan dikirim ke pengurus RT"; muncul di dashboard (B-09) | |
| A-15 | Kontak RT → WhatsApp | Membuka WhatsApp ke nomor pengurus RT 01 | |
| A-16 | Keluar dari akun | Kembali ke layar login tanpa error; notifikasi tidak lagi masuk ke HP ini | |

## B. Ketua / Sekretaris RT (dashboard)

| No | Langkah | Hasil yang diharapkan | Hasil |
|----|---------|-----------------------|-------|
| B-01 | Data Warga → panel "pendaftaran baru" → periksa pendaftar A-01 → Setujui | Pendaftar hilang dari panel; warga menerima notifikasi (A-03) | |
| B-02 | Data Warga → Daftarkan warga → isi data KK baru tanpa akun → simpan | KK baru muncul di daftar; jika pindah halaman sebelum simpan, muncul peringatan "Tinggalkan halaman?" | |
| B-03 | Buka detail KK → Lihat foto KTP | Foto baru tampil setelah tombol "Lihat foto KTP" ditekan; akses tercatat | |
| B-04 | TTD Surat → buka surat A-06 → Minta revisi dengan catatan | Status "Revisi warga"; warga menerima notifikasi | |
| B-05 | Buka surat A-07 → Setujui & TTD | Status "Menunggu RW" | |
| B-06 | Pengaduan → buka A-09 → Proses dengan catatan | Status "Diproses"; warga menerima notifikasi | |
| B-07 | Tandai selesai + foto bukti | Status "Selesai"; foto bukti tampil di aplikasi warga | |
| B-08 | Pengumuman → buat pengumuman untuk RT 01 + gambar | Warga RT 01 menerima; warga RT lain tidak melihatnya | |
| B-09 | Data Warga → panel reset password → atur password baru untuk A-14 | Warga bisa login dengan password baru dan diminta menggantinya | |
| B-10 | Sekretaris RT: coba buka menu Keuangan / Tagihan dari RW | Menu tidak tampil; membuka URL langsung → "Tidak ada akses" | |
| B-11 | Ketua RT: Kelola Admin RT → buat akun Staf dengan izin "Tanggapi pengaduan" saja | Staf hanya melihat menu Pengaduan | |
| B-12 | Filter daftar surat/pengaduan → salin URL → buka di tab baru | Filter yang sama langsung terpasang | |

## C. Bendahara RT (dashboard)

| No | Langkah | Hasil yang diharapkan | Hasil |
|----|---------|-----------------------|-------|
| C-01 | Tagihan dari RW → lihat tagihan bulan berjalan | Jumlah = nominal per KK × KK aktif RT 01; tunggakan bulan lalu ditandai | |
| C-02 | Kirim pembayaran → pilih bulan → metode transfer → unggah bukti JPG → kirim | Status "Menunggu verifikasi RW" | |
| C-03 | (setelah E-03 ditolak) Lihat alasan penolakan → kirim ulang | Alasan tampil; kiriman baru masuk antrean verifikasi | |
| C-04 | Coba buka menu TTD Surat / Data Warga | Tidak tampil / "Tidak ada akses" | |

## D. Ketua RW / Sekretaris RW (dashboard)

| No | Langkah | Hasil yang diharapkan | Hasil |
|----|---------|-----------------------|-------|
| D-01 | Ringkasan → periksa angka KK, surat menunggu, pengaduan, pengumuman | Angka sesuai data uji; bila satu data gagal dimuat tampil "Coba lagi", bukan angka kosong | |
| D-02 | Template Surat → unggah .docx dengan variabel `[nama]`, `[nik]` → aktifkan | Variabel terdeteksi; template muncul di aplikasi warga | |
| D-03 | TTD Surat → buka surat B-05 → Setujui & TTD | Status "Selesai"; nomor surat sesuai format di Setting → Tanda tangan | |
| D-04 | Sekretaris RW: periksa surat → Sahkan a.n. Ketua RW | PDF memuat keterangan "a.n. Ketua RW" | |
| D-05 | TTD massal → periksa daftar surat di dialog → TTD semua | Hanya surat yang tampil di dialog yang ditandatangani | |
| D-06 | Kelola Admin RT → buat/ganti Ketua RT, reset password, nonaktifkan | Perubahan berlaku; akun nonaktif tidak bisa login | |
| D-07 | Setting → Akun Admin RW → tambah Sekretaris & Bendahara RW | Masing-masing hanya melihat menu sesuai jabatan | |
| D-08 | (saat A-12) Perhatikan dashboard di tab mana pun | Banner merah "peringatan darurat aktif" + notifikasi browser (bila diizinkan di Setting → Notifikasi) | |
| D-09 | Darurat → buka peringatan → Tandai sudah ditangani + catatan | Status "Ditangani"; warga pengirim menerima kabar | |
| D-10 | Pengumuman → kirim ke semua RT → lihat jumlah dibaca | Perkiraan penerima & jumlah dibaca tampil | |
| D-11 | Buka dashboard di HP (lebar layar kecil) | Menu pindah ke bawah layar, semua halaman bisa dipakai tanpa geser ke samping | |
| D-12 | Matikan Wi-Fi sebentar saat dashboard terbuka, lalu nyalakan | Tetap login; data dimuat ulang setelah koneksi kembali | |

## E. Bendahara RW (dashboard)

| No | Langkah | Hasil yang diharapkan | Hasil |
|----|---------|-----------------------|-------|
| E-01 | Keuangan → Iuran → buat iuran bulanan per KK dengan 2 item | Tagihan RT terbentuk sesuai jumlah KK aktif tiap RT | |
| E-02 | Verifikasi → buka kiriman C-02 → periksa bukti → Setujui → konfirmasi | Bulan terkait lunas; masuk kas RW tanggal hari ini | |
| E-03 | Verifikasi → tolak kiriman lain dengan alasan | RT melihat alasan (C-03) | |
| E-04 | Catat setoran langsung (tunai) untuk RT 02 | Status RT 02 lunas untuk bulan tersebut | |
| E-05 | Kas RW → tambah pengeluaran + bukti | Saldo kas berkurang; bukti bisa dibuka | |
| E-06 | Laporan → pilih bulan → Export Excel & Cetak PDF | File terunduh; angka sama dengan layar | |
| E-07 | Tutup buku bulan lalu → coba ubah transaksi bulan itu | Ditolak dengan pesan bahwa periode sudah ditutup | |

## F. Pengurus lewat aplikasi HP (mode pengurus)

| No | Langkah | Hasil yang diharapkan | Hasil |
|----|---------|-----------------------|-------|
| F-01 | Aplikasi → Masuk sebagai pengurus → login Ketua RT 01 | Tab sesuai izin (Surat, Pengaduan, Darurat); badge jumlah menunggu | |
| F-02 | Surat → TTD surat yang menunggu | Sama dengan B-05 | |
| F-03 | Pengaduan → proses & selesaikan dengan foto | Sama dengan B-06/B-07 | |
| F-04 | Darurat → tandai ditangani | Sama dengan D-09 | |
| F-05 | Pengurus yang juga warga: login warga & pengurus bersamaan, lalu pindah mode | Kedua sesi aktif; keluar dari satu tidak mengeluarkan yang lain | |

## G. Keamanan & akses (lintas peran)

| No | Langkah | Hasil yang diharapkan | Hasil |
|----|---------|-----------------------|-------|
| G-01 | Login RT 01, buka URL detail KK milik RT 02 | "Tidak ada akses" / data tidak tampil | |
| G-02 | Akun warga: coba buka dashboard dengan No. HP warga | Tidak bisa masuk ke dashboard pengurus | |
| G-03 | Login yang sama di dua komputer; ganti password di salah satunya | Komputer lain keluar otomatis | |
| G-04 | Salah password 5× berturut-turut | Login dibatasi sementara dengan pesan yang jelas | |
| G-05 | Buka situs dengan `http://` | Dialihkan ke `https://` | |

---

## Belum masuk UAT tahap ini

Fitur berikut ada di proposal, tetapi menunggu backend atau perangkat. Rinciannya ada di `docs/architecture/api-usulan-fe-2026-10.md`.

| Fitur | Proposal | Status |
|-------|----------|--------|
| Laporan kejadian keamanan + penugasan PIC | §7 | Menunggu API |
| Akun Petugas Keamanan & Technical Admin | §10 | Menunggu API |
| Pemisahan kritik / saran / laporan + kategori sesuai proposal | §6 | Menunggu API |
| Kategori pengumuman | §5 | Menunggu API |
| Push notifikasi ke HP pengurus | §8 | Menunggu API |
| CCTV live | §9 | Menunggu perangkat NVR RW + API |

## Berita acara

| Peran | Nama | Tanggal | Tanda tangan |
|-------|------|---------|--------------|
| Ketua RW 08 | | | |
| Perwakilan RT | | | |
| Arikaiva | | | |

Hasil: ☐ Diterima ☐ Diterima dengan catatan (perbaikan sebelum Go-Live) ☐ Belum diterima
