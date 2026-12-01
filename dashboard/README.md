# Dashboard — Pengurus RW 08

Dashboard web untuk pengurus RW & RT. **React + TypeScript + Vite + Tailwind CSS**, terhubung ke API di folder `api/`.

## Menjalankan

```bash
cd dashboard
npm install
cp .env.example .env        # VITE_API_URL default: http://localhost:4000/api/v1
npm run dev                 # http://localhost:5173
```

API (`api/`) harus berjalan di port 4000. Origin `http://localhost:5173` sudah terdaftar di `CORS_ORIGINS` API.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Type-check + build produksi ke `dist/` |
| `npm run typecheck` | Type-check saja |

## Status halaman

| Menu | Status |
|---|---|
| Login, ganti password wajib | Terhubung API |
| Data Warga (daftar, daftarkan beserta istri/suami, anak & anggota lain, detail & ubah, anggota, tempat tinggal, foto KTP, identitas lengkap, reset password warga, permintaan lupa password dari aplikasi, import Excel data KK, persetujuan pendaftaran dari aplikasi, status akun & lepas akun, tandai pindah, hapus) | Terhubung API |
| Template Surat (daftar, unggah .docx, editor A4, isian warga, aktif/nonaktif, unduh, pratinjau, duplikat, hapus) | Terhubung API |
| Kelola Admin RT (pengurus per RT, buat/ubah/ganti/nonaktif/hapus, reset password, staf jabatan bebas, batas izin RW & matriks hak akses) | Terhubung API |
| Pengurus RT untuk Ketua RT (kelola Sekretaris, Bendahara & staf RT sendiri, hak akses dalam batas RW) | Terhubung API |
| Setting → Akun & keamanan, Tanda tangan (unggah/gambar, cap & format nomor surat), Akun Admin RW, Wilayah & RT (baca) | Terhubung API |
| Pengurus RW per jabatan (Ketua RW semua menu; Sekretaris RW: surat — periksa kelengkapan & sahkan a.n. Ketua RW — pengumuman, data warga tanpa NIK lengkap & KTP; Bendahara RW: keuangan) diatur di Akun Admin RW | Terhubung API |
| TTD Surat (daftar, TTD massal RW, tinjauan: pratinjau, isian, lampiran, riwayat, Setujui & TTD / Revisi / Tolak, unduh surat final) | Terhubung API |
| Setting → Profil RW (kop surat, logo) | Terhubung API |
| Pengaduan (filter status/RT/kategori, panel ringkas, detail lengkap + foto + kontak pelapor, Proses / Tandai selesai + foto bukti / Tolak) | Terhubung API |
| Pengumuman (terbit ke semua RT / RT terpilih, perkiraan penerima, gambar, jumlah dibaca, ubah / hapus / turunkan) | Terhubung API |
| Keuangan RW & billing RT → RW (Admin RW: iuran setoran bulanan / tahunan / sekali bayar — per KK (rincian item × jumlah KK aktif RT; nama, jumlah & nominal item bebas diatur, nominal item bisa berbeda per RT) atau nominal tetap per RT, status lunas / menunggak per RT per tahun (Jan–Des, pilihan tahun, tunggakan tahun lain ditandai per RT) & total dibayar, verifikasi kiriman RT, catat setoran langsung (bulan dibayar + opsional sampai bulan; dari detail iuran hanya iuran tersebut), batalkan setoran, rekening tujuan, kas RW & bukti, laporan, tutup buku, export Excel / cetak PDF. Pengurus RT dengan izin "Bayar tagihan RW": menu Tagihan dari RW — lihat tagihan & tunggakan, kirim pembayaran + bukti, riwayat & alasan penolakan) | Terhubung API |
| Setting → Notifikasi (izin notifikasi browser untuk peringatan darurat, daftar notifikasi warga) | Terhubung (browser) |
| CCTV, Setting → Integrasi CCTV | **Belum aktif**: disembunyikan (menu, rute, dan izin "Lihat CCTV") kecuali build dengan `VITE_FEATURE_CCTV=true`; saat dinyalakan, halaman menampilkan langkah integrasi dan menu ditandai "segera". |

## Rilis produksi

```bash
cd dashboard
npm ci
npm run build               # .env.production mengosongkan VITE_API_URL → same-origin /api/v1
rsync -a --delete dist/ server:/var/www/rw08/dashboard/dist/
```

- `.env.production` wajib menimpa `VITE_API_URL` lokal; kalau tidak, bundle mengarah ke `localhost:4000` dan login produksi gagal (CORS).
- `VITE_API_URL` hanya untuk pengembangan atau API di domain lain.
- `VITE_FEATURE_CCTV` dibiarkan mati sampai backend kamera siap.
- Konfigurasi nginx (dashboard statis + `/api/` ke API) ada di [`deploy/nginx.conf`](../deploy/nginx.conf). `index.html` tidak di-cache, jadi rilis baru langsung terpakai.

## Struktur

```
src/app/router.tsx          rute + pemuatan halaman per kebutuhan (code splitting)
src/auth/                   sesi login (AuthProvider) & penjaga rute
src/lib/api.ts              klien API: token di memori, refresh otomatis via cookie httpOnly
src/lib/                    tipe data API, format tanggal/rupiah, util
src/components/layout/      kerangka: kolom ikon, kepala halaman, sub-menu Setting
src/components/ui/          komponen dasar (Button, Field, Modal, Toast, Table, Badge, Menu, …)
src/features/<modul>/       halaman per modul
src/styles/index.css        token desain (terang/gelap) & gaya dokumen A4
```

## Keamanan

- Token akses hanya di memori (tidak di localStorage); sesi dipulihkan lewat cookie refresh httpOnly milik API.
- Menu & tombol tampil sesuai izin dari `GET /me`; pemeriksaan izin yang sebenarnya tetap di server.
- Gambar privat (KTP, tanda tangan, cap) diambil dengan token lalu ditampilkan sebagai object URL — tidak pernah lewat URL publik.
- NIK lengkap & foto KTP hanya dimuat saat diminta dan tidak disimpan di cache.
