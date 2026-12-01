# DESIGN.md — Rewwin Civic Prestige (Dashboard)

> Surface **Balai / Panel Pengurus** di browser.
> Visual: Stitch *Rewwin Civic Prestige* (navy institusional, crimson SOS, glass-refined).

## Identity

- **Produk:** Kabar RW / Portal Pengurus RW 08 Rewwin
- **Karakter:** civic prestige — bersih, institusional, modern, ramah multi-generasi
- **Bukan:** editorial koran (serif Newsreader, radius 0), bukan SaaS purple

## Palette (token di `src/styles/index.css`)

| Token | Hex | Fungsi |
|-------|-----|--------|
| Primary | `#003178` | Brand, CTA, nav aktif |
| Primary container | `#0d47a1` | Hover / gradient header |
| Secondary | `#bb0318` | SOS, prioritas tinggi |
| Tertiary | `#003d29` / `#00573b` | Lunas, terverifikasi |
| Surface / background | `#faf8ff` | Canvas |
| Surface container lowest | `#ffffff` | Kartu / sidebar |
| On-surface | `#131b2e` | Teks utama |

## Typography

- Headline / body: **Plus Jakarta Sans**
- Label / chip: **Inter**
- Mono (jam, nominal): **JetBrains Mono**

## Motifs

- Sidebar tetap `w-72`, active pill navy
- Kartu `rounded-2xl`, bayangan lembut
- Tombol pill (`rounded-full`), tinggi sentuh ~44–48px
- Badge status pill (lunas / proses / urgent)

## Liveliness

| Dial | Nilai | Artinya |
|------|-------|---------|
| ENERGY | 3 | KPI cards, welcome bar, CTA navy |
| RHYTHM | 3 | Section groups di sidebar, grid KPI |
| MOTION | 2 | Hover scale/shadow singkat; tanpa pulse SOS di dashboard |

## Anti-patterns

- Accent merah di setiap link/statistik
- Em dash (`—`) di copy UI
- Radius 0 / rule-double masthead (motif Balai lama)
- Infinite blink / pulse dekoratif
