# LEGACY REFERENCE ONLY — bukan stack implementasi

> **STOP:** File ini **bukan** arsitektur aktif.
>
> Implementasi FE = **Flutter** (Android + Web/PWA). Lihat:
> - [`../frontend-architecture.md`](../frontend-architecture.md)
> - [`../phases/api-backlog.md`](../phases/api-backlog.md)
> - [`../phases/roadmap.md`](../phases/roadmap.md)
>
> Isi di bawah berasal dari draft awal (Kotlin/Compose). Dipertahankan **hanya** sebagai
> referensi pola envelope API, error, dan daftar endpoint historis. Jangan bootstrap
> project Compose dari dokumen ini.

---

# Frontend Architecture — Rewwin (DRAFT LAMA)

## Architecture decision summary

Repository ini belum memiliki source code, sehingga keputusan berikut menjadi baseline
engineering untuk direview sebelum bootstrap project.

Recommended stack (DRAFT LAMA — SUPERSEDED):

- **Kotlin + Jetpack Compose** untuk native Android. ← **DIGANTI Flutter**
- **Material 3** untuk design system.
- **Navigation Compose** untuk navigasi typed/deep-link-safe.
- **ViewModel + StateFlow** untuk state screen.
- **Hilt** untuk dependency injection.
- **Retrofit + OkHttp + Kotlinx Serialization** untuk API.
- **Room** untuk draft lokal dan cache metadata non-sensitif.
- **DataStore + Android Keystore** untuk session metadata/token yang diperlukan.
- **WorkManager** untuk retry upload yang aman dan pekerjaan background terbatas.
- **Coil** untuk preview gambar/dokumen yang didukung.
- **ZXing atau library QR yang disetujui saat bootstrap** untuk membaca QR; penerbitan
  QR dokumen tetap menjadi tanggung jawab backend sesuai keputusan security.

Alasan pemilihan (historis):

- Kanal resmi Tahap 1 adalah Android/APK, sehingga native memberi kontrol baik atas
  lifecycle, file picker, background work, dan distribusi APK.
- Compose memudahkan penggunaan Material 3 dan pengujian UI state secara terisolasi.
- Feature modular menjaga modul surat, billing, dan komunikasi tidak saling mengikat.
- Tidak menambahkan library sebelum kebutuhan dan lisensinya diverifikasi.

## Batas arsitektur

Frontend tidak menjadi sumber kebenaran untuk permission, nominal billing, status surat,
atau validitas QR. Backend wajib mengulang validasi pada setiap endpoint. Client bertugas
menampilkan capability yang dikembalikan backend dan memberi feedback yang jelas.

## Catatan migrasi status surat (Sep 2026)

Baseline FE/API MVP:

- `escalate_to_rw` → `ditinjau_rw` (bukan step UI terpisah “diteruskan”)
- `approve_and_issue` → `dokumen_terbit` + **stempel + TTD wajib**
- QR = deferred

Detail kontrak aktif: [`../phases/api-backlog.md`](../phases/api-backlog.md).

---

*(Sisa dokumen historis di bawah ini tidak dihapus agar jejak review tetap ada; abaikan
rekomendasi Compose bila bertentangan dengan file aktif di atas.)*
