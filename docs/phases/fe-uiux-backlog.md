# FE UI/UX — Backlog Semua Fase

Checklist kerja **frontend** per fase. Design arah: [`../../mobile/DESIGN.md`](../../mobile/DESIGN.md).  
Roadmap produk: [`roadmap.md`](roadmap.md).

---

## Fase 1 — Prototype (DONE)

- [x] Design tokens + Inter + shell mobile/PWA max-width
- [x] Login demo + role picker
- [x] Beranda per role
- [x] Surat: list/filter, form, detail, revisi, timeline, unduh contoh
- [x] Blok pengesahan stempel + TTD (visual) saat terbit
- [x] Billing RT→RW klikable
- [x] Pengumuman + kritik/saran
- [x] Keamanan + SOS + CCTV placeholder
- [x] Profil / logout / bantuan
- [x] Banner “Data contoh”
- [x] APK debug + PWA manifest

---

## Fase 1.5 — UAT UX

- [ ] Skenario demo per role (skrip 30–45 menit)
- [ ] Catat issue severity: blocker / major / minor
- [ ] Perbaiki label CTA yang membingungkan
- [ ] Pastikan empty/error punya next action
- [ ] Pastikan konfirmasi approve menyebut stempel+TTD
- [ ] Cek tap target ≥44px & tidak ada scroll horizontal di HP kecil
- [ ] Re-export APK setelah must-fix
- [ ] Notul UAT ditandatangani PIC (atau chat approval tertulis)

---

## Fase 2 — API wiring

### Fondasi
- [ ] Package network + secure storage token
- [ ] AuthRepository; hapus ketergantungan DemoStore di path production
- [ ] Global error snackbar/dialog + field errors
- [ ] Pull-to-refresh list utama
- [ ] Environment: `dev` / `staging` / `prod` base URL

### Modul (urut)
- [ ] Auth + `/me` → shell capability-driven
- [ ] Role: pisah `rwAdmin` → `rw` + `admin` (Bendahara); tambah `technical_admin`
- [ ] Push notifikasi FCM: `firebase_messaging`, register token, deep link ke SOS/surat
- [ ] Dashboard summary (tunggakan, emergency report, aktivitas)
- [ ] Letters CRUD/transitions
- [ ] Billing (+ tunggakan, rekap)
- [ ] Announcements (+ pengumuman RT, target penerima) + complaints (kategori proposal)
- [ ] Security incidents (kategori, lokasi, foto, PIC) + SOS (lokasi)
- [ ] CCTV: daftar kamera per area dari API (stream menyusul Fase 3)
- [ ] Build flavor: `demo` vs `api`

### UI/UX quality bar
- [ ] Setiap list: loading skeleton/indicator + empty + error retry
- [ ] Mutation button disable saat submitting
- [ ] Tidak ada aksi yang `onPressed: () {}` tanpa label “Belum tersedia”
- [ ] Tidak ada metric fiktif tanpa sumber API

---

## Fase 3 — File & pengesahan resmi

- [ ] File picker + validasi tipe/ukuran di client
- [ ] Upload progress + cancel + retry
- [ ] Preview gambar/PDF lampiran
- [ ] Download PDF issued + share sheet (opsional)
- [ ] Tampilkan endorsement dari API; handle `ASSET_MISSING` (stempel/TTD belum di server)
- [ ] Copy UI: “Surat tanpa stempel/TTD tidak diterbitkan”
- [ ] CCTV live player (HLS/WebRTC) + state “kamera offline” / “perangkat belum kompatibel”

---

## Fase 4 — Release

- [ ] Icon/splash final, app name store-facing
- [ ] `--release` APK/App Bundle + signing di luar repo
- [ ] Matikan demo role switcher & DemoBanner di release
- [ ] Smoke test PWA staging URL HTTPS
- [ ] Versiing / changelog singkat untuk training
- [ ] Checklist aksesibilitas singkat (TalkBack spot, contrast)

---

## Fase 5 — Change Request FE

- [ ] Preference notifikasi per kategori (bila diminta)
- [ ] QR viewer + deep link verifikasi (bila disepakati)
- [ ] Multi-role switcher resmi
- [ ] Layar untuk fitur baru di luar proposal

---

## Antislop / craft gates (setiap fase UI)

- Palette dari `DESIGN.md` (navy/merah brand), bukan ungu gradient default
- Satu aksen merah untuk kritis/SOS/pengesahan, bukan di semua chip
- Copy Indonesia konkret; tanpa buzzword
- Evidence: angka dari API atau label jujur
- Motion: feedback tap saja (MOTION 1) kecuali diputuskan naik
- Mobile reflow; web tetap shell sempit

---

## Definisi selesai FE per fase

| Fase | FE Done bila |
|------|----------------|
| 1 | Demo offline lengkap — **DONE** |
| 1.5 | Must-fix UAT closed + APK baru |
| 2 | Staging E2E tanpa DemoStore untuk P0–P4 + push SOS diterima di HP |
| 3 | Upload + unduh PDF stempel+TTD sukses di HP; CCTV live untuk perangkat kompatibel |
| 4 | Release artifact + demo training |
| 5 | CR signed + layar shipped |
