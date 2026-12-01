# Mobile UI scope — Stitch pack 2

UI mengikuti proposal Stitch **Rewwin Civic Prestige**. Modul tanpa API tetap
**ditampilkan** (shell + banner) agar wiring BE nanti tidak 2× kerja.

## Live (API ada)

Auth, beranda, surat end-to-end, SOS, kritik/saran/laporan, pengumuman,
KK/KTP, panel pengurus surat/SOS/warta/laporan.

## Shell UI (belum di-wire ke mobile — jangan isi data palsu)

| Stitch | Route / entry | Catatan BE |
|---|---|---|
| `billing_iuran_rt_ke_rw` | Tab **Iuran** + `/iuran` | Ada jejak `/finance/*` di API — belum dipakai mobile |
| `pembayaran_upload_bukti…` | `/iuran/bayar` | Idem |
| `panel_bendahara…` | `/staff/billing` (Akun pengurus) | Idem |
| `mobile_satpam_dispatch…` | `/satpam` (Akun) | Belum ada role/endpoint Satpam |
| `buku_data_warga…` | `/staff/residents` | Ada `/households` di API — belum dipakai mobile |
| `keamanan_sos_cctv…` | `/cctv` (tile beranda) | NVR terpisah |

Pengumuman: `/announcements` (keluar dari tab nav; diganti Iuran ala Stitch).

## Out of scope mobile (desktop command)

`executive_dashboard`, `pusat_komando`, `verifikasi_approval` split,
`matriks_peran`, `modul_keuangan` desktop, `manajemen_aspirasi` desktop,
`pusat_publikasi_warta_edaran`.

## Keep

SOS FAB + hold/pulse · tokens Civic Prestige · kontras `onDark` di permukaan gelap.
