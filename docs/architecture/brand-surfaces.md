# Brand surfaces — dua permukaan satu produk

Rewwin memakai **dua bahasa visual** yang disengaja, bukan drift yang belum selesai.

| Surface | Klien | Karakter | Token utama |
|---------|--------|----------|-------------|
| **Lapangan** | Flutter `mobile/` | Modern civic consumer (AppBar putih, hero navy, CTA pill) | Navy `#123E7A`, Inter, card 24 / CTA 28 — lihat `mobile/DESIGN.md` |
| **Balai** | Vite `dashboard/` | Editorial back-office, mirip kop surat / koran RW | Kertas/ink, Newsreader + Public Sans, sudut 0 — lihat `dashboard/DESIGN.md` + `dashboard/src/styles/index.css` |

## Aturan

1. **Jangan** memaksa dashboard menjadi Material navy kecuali kelak ada keputusan brand tunggal tertulis.
2. **Samakan** yang lintas surface: copy Indonesia, label status (mis. pengaduan `NEW` = “Terkirim”), istilah modul (**Pengaduan & masukan** untuk warga), alur bisnis (surat / darurat / keuangan).
3. Merah brand: SOS & aksi kritis di app; accent editorial di dashboard — keduanya boleh berbeda intensitas selama makna urgensi jelas.
4. Fitur demo (CCTV): jujur “segera / belum live”, tanpa fake feed di kedua surface.
5. Login dashboard menampilkan penanda **Balai** agar pengurus sadar beda surface dari app HP (Material navy).

## Istilah produk (warga)

- Nama modul di app: **Pengaduan & masukan**
- CTA kirim: **Kirim ke pengurus**
- Subtipe form tetap: Kritik / Saran / Laporan
- Di dashboard pengurus, judul operasional tetap **Pengaduan** (fokus penanganan)
